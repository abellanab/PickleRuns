import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export interface HostApprovedEmailProps {
  displayName: string;
  createRunUrl: string;
}

export function HostApprovedEmail({ displayName, createRunUrl }: HostApprovedEmailProps) {
  const name = displayName?.trim() ? displayName : "baller";
  return (
    <Html>
      <Head />
      <Preview>Congrats, you can now host a game on PickleRuns.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Text style={wordmark}>PICKLERUNS</Text>
            <div style={accentBar} />
          </Section>

          <Heading style={heading}>
            You&apos;re <span style={accentText}>approved</span>, {name}.
          </Heading>

          <Text style={text}>Congrats, you can now host a game on PickleRuns.</Text>
          <Text style={text}>
            Create a run, share the code, and let players join from their phones.
          </Text>

          <Section style={buttons}>
            <Button href={createRunUrl} style={button}>
              Create a run
            </Button>
          </Section>

          <div style={divider} />
          <Text style={signoff}>See you on the court.</Text>
        </Container>
      </Body>
    </Html>
  );
}

export default HostApprovedEmail;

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

const buttons = {
  margin: "20px 0 0",
};

const button = {
  backgroundColor: "#c6ff1a",
  color: "#16181a",
  fontFamily: "'Barlow Condensed', Arial, sans-serif",
  fontSize: "16px",
  fontWeight: 800,
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
  textDecoration: "none",
  display: "inline-block",
  padding: "14px 24px",
  borderRadius: "10px",
};

const divider = {
  borderTop: "1px solid #33383c",
  margin: "24px 0",
};

const signoff = {
  fontFamily: "'Barlow Condensed', Arial, sans-serif",
  fontSize: "13px",
  fontWeight: 700,
  textTransform: "uppercase" as const,
  letterSpacing: "1.5px",
  color: "#666c71",
  margin: "0",
};
