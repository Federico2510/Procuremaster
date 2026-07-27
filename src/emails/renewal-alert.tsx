import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type RenewalAlertEmailProps = {
  contractTitle: string
  vendorName: string
  endDate: string
  daysRemaining: number
  contractUrl: string
}

export default function RenewalAlertEmail({
  contractTitle,
  vendorName,
  endDate,
  daysRemaining,
  contractUrl,
}: RenewalAlertEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{`${contractTitle} expires in ${daysRemaining} days`}</Preview>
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
          <Heading style={{ fontSize: '20px', color: '#92400E' }}>Contract renewal approaching</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            <strong>{contractTitle}</strong> with <strong>{vendorName}</strong> expires on{' '}
            <strong>{endDate}</strong> ({daysRemaining} days remaining).
          </Text>
          <Button
            href={contractUrl}
            style={{
              backgroundColor: '#1D4ED8',
              color: '#FFFFFF',
              padding: '12px 24px',
              borderRadius: '4px',
              fontSize: '14px',
              textDecoration: 'none',
              display: 'inline-block',
              marginTop: '16px',
            }}
          >
            View Contract
          </Button>
        </Container>
      </Body>
    </Html>
  )
}
