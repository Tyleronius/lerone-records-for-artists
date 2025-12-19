// Email service abstraction layer for Brevo (Sendinblue)
// This allows easy swapping of email providers in the future

const brevoApiKey = Deno.env.get("BREVO_API_KEY");
const defaultSenderEmail = Deno.env.get("DEFAULT_SENDER_EMAIL") || "noreply@leronerecords.com";
const defaultSenderName = Deno.env.get("DEFAULT_SENDER_NAME") || "Lerone Records";

export const sendEmail = async ({ 
  to, 
  subject, 
  htmlContent, 
  textContent, 
  senderName = defaultSenderName, 
  senderEmail = defaultSenderEmail 
}) => {
  if (!brevoApiKey) {
    console.error("BREVO_API_KEY is not set. Email cannot be sent via Brevo.");
    throw new Error("Email service not configured. Please set BREVO_API_KEY.");
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject: subject,
        htmlContent: htmlContent,
        textContent: textContent,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Brevo API error:', errorData);
      throw new Error(`Failed to send email via Brevo: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    console.log('Email sent successfully via Brevo:', data);
    return { success: true, provider: 'Brevo', messageId: data.messageId };

  } catch (error) {
    console.error('Error sending email via Brevo:', error);
    throw error;
  }
};

// Helper function to hash tokens
export async function hashToken(token, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(token + salt);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashedToken = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashedToken;
}