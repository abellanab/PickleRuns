import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export const FEEDBACK_KIND_LABELS = { bug: "Bug", idea: "Idea", other: "Other" } as const;

export interface FeedbackEmailProps {
  kind: keyof typeof FEEDBACK_KIND_LABELS;
  message: string;
  contactEmail: string | null;
  page: string | null;
  signedIn: boolean;
}

export function FeedbackEmail({ kind, message, contactEmail, page, signedIn }: FeedbackEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{message}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Text style={wordmark}>PICKLERUNS</Text>
            <div style={accentBar} />
          </Section>

          <Heading style={heading}>
            New feedback: <span style={accentText}>{FEEDBACK_KIND_LABELS[kind]}</span>
          </Heading>

          <Text style={messageText}>{message}</Text>

          <div style={divider} />
          <Text style={text}>
            <strong style={strong}>From:</strong> {signedIn ? "Signed-in user" : "Guest"}
          </Text>
          <Text style={text}>
            <strong style={strong}>Page:</strong> {page ?? "Unknown"}
          </Text>
          <Text style={text}>
            <strong style={strong}>Reply to:</strong> {contactEmail ?? "No email given"}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default FeedbackEmail;

const body = {
  backgroundColor: "#16181a",
  margin: "0",
  padding: "24px 0",
  fontFamily: "Barlow, Arial, Helvetica, sans-serif",
};

const container = {
  margin: "0 auto",
  padding: "32px",
  maxWidth: "480px",
  backgroundColor: "#1c1f22",
  border: "1px solid #33383c",
  borderRadius: "16px",
};

const header = {
  marginBottom: "24px",
};

const wordmark = {
  fontFamily: "'Barlow Condensed', Arial, sans-serif",
  fontSize: "30px",
  fontWeight: 800,
  letterSpacing: "0.5px",
  textTransform: "uppercase" as const,
  color: "#d4d8db",
  margin: "0",
  lineHeight: "1",
};

const accentBar = {
  width: "48px",
  height: "3px",
  backgroundColor: "#c6ff1a",
  borderRadius: "2px",
  marginTop: "10px",
};

const heading = {
  fontFamily: "'Barlow Condensed', Arial, sans-serif",
  fontSize: "24px",
  fontWeight: 800,
  textTransform: "uppercase" as const,
  letterSpacing: "0.3px",
  color: "#d4d8db",
  margin: "0 0 16px",
};

const accentText = {
  color: "#c6ff1a",
};

const text = {
  fontSize: "15px",
  lineHeight: "24px",
  color: "#9ba1a6",
  margin: "0 0 14px",
};

const messageText = {
  fontSize: "16px",
  lineHeight: "25px",
  color: "#d4d8db",
  margin: "0",
  whiteSpace: "pre-wrap" as const,
  wordBreak: "break-word" as const,
};

const strong = {
  color: "#d4d8db",
};

const divider = {
  borderTop: "1px solid #33383c",
  margin: "24px 0",
};
