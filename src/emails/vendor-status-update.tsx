import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type VendorStatusUpdateEmailProps = {
  rfpTitle: string
  orgName: string
  status: 'shortlisted' | 'not_selected' | 'contracted'
}

const STATUS_COPY: Record<VendorStatusUpdateEmailProps['status'], { heading: string; body: string }> = {
  shortlisted: {
    heading: 'Your proposal has been shortlisted',
    body: 'has shortlisted your proposal for further review.',
  },
  not_selected: {
    heading: 'Update on your proposal',
    body: 'has selected another vendor for this opportunity. Thank you for your submission.',
  },
  contracted: {
    heading: 'Congratulations — your proposal was approved',
    body: 'has approved your proposal. Their procurement team will be in touch with next steps.',
  },
}

export default function VendorStatusUpdateEmail({ rfpTitle, orgName, status }: VendorStatusUpdateEmailProps) {
  const copy = STATUS_COPY[status]
  return (
    <Html>
      <Head />
      <Preview>{copy.heading}</Preview>
      <Body style={{ fontFamily: 'Arial, sans-serif', backgroundColor: '#F8FAFC' }}>
        <Container
          style={{
            backgroundColor: '#FFFFFF',
            padding: '32px',
            borderRadius: '4px',
            maxWidth: '480px',
            margin: '40px auto',
          }}
        >
          <Heading style={{ fontSize: '20px', color: '#0F172A' }}>{copy.heading}</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            <strong>{orgName}</strong> {copy.body}
          </Text>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            RFP: <strong>{rfpTitle}</strong>
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
