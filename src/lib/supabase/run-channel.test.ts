import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeChannel = {
  topic: string;
  on: (type: string, filter: unknown, handler: (msg: { payload: unknown }) => void) => FakeChannel;
  subscribe: (callback: (status: string) => void) => FakeChannel;
  status: (status: string) => void;
  send: (payload: unknown) => void;
};

const channels: FakeChannel[] = [];

function fakeChannel(topic: string): FakeChannel {
  let onMessage: (msg: { payload: unknown }) => void = () => undefined;
  let onStatus: (status: string) => void = () => undefined;
  const channel: FakeChannel = {
    topic,
    on: (_type, _filter, handler) => {
      onMessage = handler;
      return channel;
    },
    subscribe: (callback) => {
      onStatus = callback;
      return channel;
    },
    status: (status) => onStatus(status),
    send: (payload) => onMessage({ payload }),
  };
  channels.push(channel);
  return channel;
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ channel: fakeChannel, removeChannel: async () => "ok" }),
}));

let subscribeRunChanges: typeof import("@/lib/supabase/run-channel").subscribeRunChanges;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { hidden: false });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  channels.length = 0;
  vi.resetModules();
  ({ subscribeRunChanges } = await import("@/lib/supabase/run-channel"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function watch(runId = "run-1") {
  const onChange = vi.fn();
  const onLagging = vi.fn();
  const stop = subscribeRunChanges(runId, onChange, onLagging);
  return { onChange, onLagging, stop };
}

describe("subscribeRunChanges", () => {
  it("shares one channel per run and forwards messages to every subscriber", () => {
    const a = watch();
    const b = watch();
    channels[0].status("SUBSCRIBED");

    channels[0].send({ table: "games", id: "g1", score: true });

    expect(channels.map((c) => c.topic)).toEqual(["run:run-1"]);
    expect(a.onChange).toHaveBeenCalledExactlyOnceWith({ table: "games", id: "g1", score: true });
    expect(b.onChange).toHaveBeenCalledTimes(1);
  });

  it("says nothing and does not poll when the connection takes a few seconds", () => {
    const { onChange, onLagging } = watch();
    vi.advanceTimersByTime(4000);
    channels[0].status("SUBSCRIBED");
    vi.advanceTimersByTime(60_000);

    expect(onLagging).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports lag and polls every 10 to 15 seconds while the channel is refused", () => {
    const { onChange, onLagging } = watch();
    channels[0].status("CHANNEL_ERROR");
    vi.advanceTimersByTime(5000);
    expect(onLagging).toHaveBeenCalledExactlyOnceWith(true);
    expect(onChange).not.toHaveBeenCalled();

    vi.advanceTimersByTime(55_000);
    expect(onChange.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(onChange.mock.calls.length).toBeLessThanOrEqual(6);
    expect(onChange).toHaveBeenLastCalledWith({ table: "resync" });
  });

  it("catches up once and stops polling after it reconnects", () => {
    const { onChange, onLagging } = watch();
    channels[0].status("SUBSCRIBED");
    channels[0].status("CHANNEL_ERROR");
    vi.advanceTimersByTime(6000);
    channels[0].status("SUBSCRIBED");

    expect(onLagging.mock.calls).toEqual([[true], [false]]);
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ table: "resync" });
    vi.advanceTimersByTime(60_000);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("does not poll while the page is hidden", () => {
    const { onChange } = watch();
    vi.stubGlobal("document", { hidden: true });
    vi.advanceTimersByTime(60_000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("opens a new channel after the old one was closed by the server", () => {
    const { onChange } = watch();
    channels[0].status("SUBSCRIBED");
    channels[0].status("CLOSED");
    vi.advanceTimersByTime(15_000);
    expect(channels).toHaveLength(2);

    channels[1].status("SUBSCRIBED");
    onChange.mockClear();
    channels[1].send({ table: "courts", id: "c1" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ table: "courts", id: "c1" });
  });

  it("tells a page opened during an outage right away, and stops everything after the last one leaves", async () => {
    const first = watch();
    vi.advanceTimersByTime(6000);
    const second = watch();
    expect(second.onLagging).toHaveBeenCalledExactlyOnceWith(true);

    first.stop();
    second.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(first.onChange).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
