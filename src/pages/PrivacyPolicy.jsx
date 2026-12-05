import { Shield } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <div className="legal-page">
      <div className="legal-hero">
        <div className="legal-icon-wrap">
          <Shield size={32} />
        </div>
        <h1 className="legal-title">Privacy Policy</h1>
        <p className="legal-subtitle">Last updated: July 16, 2026</p>
      </div>

      <div className="legal-content">
        <div className="legal-card">
          <p className="legal-intro">
            At <strong>Eveyka</strong>, we respect your privacy and are committed to protecting the personal information you share with us. This Privacy Policy explains how we collect, use, and safeguard your data when you visit <a href="https://eveyka.online" className="legal-link">eveyka.online</a>.
          </p>
        </div>

        <div className="legal-section">
          <h2>1. Information We Collect</h2>
          <div className="legal-card">
            <h3>Information You Provide</h3>
            <ul>
              <li>Email address and display name when you create an account</li>
              <li>Profile photo if you choose to upload one</li>
              <li>Messages or content submitted through our contact form</li>
            </ul>
            <h3>Information Collected Automatically</h3>
            <ul>
              <li>Browser type, device type, and operating system</li>
              <li>Pages visited and time spent on the platform</li>
              <li>IP address (anonymized) and general geographic location</li>
              <li>Cookies and similar tracking technologies</li>
            </ul>
          </div>
        </div>

        <div className="legal-section">
          <h2>2. How We Use Your Information</h2>
          <div className="legal-card">
            <ul>
              <li>To provide and improve our platform and services</li>
              <li>To personalize your experience on Eveyka</li>
              <li>To respond to your inquiries and support requests</li>
              <li>To analyze usage patterns and improve content quality</li>
              <li>To comply with legal obligations</li>
              <li>To display relevant advertisements via Google AdSense</li>
            </ul>
          </div>
        </div>

        <div className="legal-section">
          <h2>3. Cookies & Tracking Technologies</h2>
          <div className="legal-card">
            <p>We use cookies to enhance your browsing experience. Cookies are small data files stored on your device. You can control cookie settings through your browser preferences.</p>
            <p>We use the following types of cookies:</p>
            <ul>
              <li><strong>Essential Cookies:</strong> Required for the platform to function correctly</li>
              <li><strong>Analytics Cookies:</strong> Help us understand how visitors interact with Eveyka</li>
              <li><strong>Advertising Cookies:</strong> Used by Google AdSense to serve relevant ads</li>
            </ul>
          </div>
        </div>

        <div className="legal-section">
          <h2>4. Google AdSense & Third-Party Advertising</h2>
          <div className="legal-card">
            <p>Eveyka may use Google AdSense to display advertisements. Google uses cookies (including the DoubleClick cookie) to serve ads based on your prior visits to our site and other websites.</p>
            <p>You may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" className="legal-link" target="_blank" rel="noopener noreferrer">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" className="legal-link" target="_blank" rel="noopener noreferrer">aboutads.info</a>.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>5. Data Sharing & Third Parties</h2>
          <div className="legal-card">
            <p>We do not sell, trade, or rent your personal information to third parties. We may share data with:</p>
            <ul>
              <li><strong>Cloudflare D1 & R2:</strong> Secure database and high-speed media storage</li>
              <li><strong>Google Analytics / AdSense:</strong> Analytics and advertising</li>
              <li><strong>Vercel:</strong> Hosting and infrastructure</li>
            </ul>
            <p>All third-party services are bound by their own privacy policies and data processing agreements.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>6. Data Retention</h2>
          <div className="legal-card">
            <p>We retain your personal data only as long as necessary to provide our services and comply with legal obligations. Account data is retained until you delete your account. Analytics data is retained for up to 26 months.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>7. Your Rights</h2>
          <div className="legal-card">
            <p>Depending on your location, you may have the following rights:</p>
            <ul>
              <li>Right to access your personal data</li>
              <li>Right to correct inaccurate data</li>
              <li>Right to request deletion of your data</li>
              <li>Right to withdraw consent at any time</li>
              <li>Right to data portability</li>
            </ul>
            <p>To exercise any of these rights, please contact us at <a href="mailto:heyeveyka@gmail.com" className="legal-link">heyeveyka@gmail.com</a>.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>8. Children's Privacy</h2>
          <div className="legal-card">
            <p>Eveyka is not intended for users under the age of 13. We do not knowingly collect personal information from children under 13. If you believe we have collected such information, please contact us immediately.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>9. Changes to This Policy</h2>
          <div className="legal-card">
            <p>We may update this Privacy Policy from time to time. We will notify you of significant changes by posting a notice on our platform. Continued use of Eveyka after such changes constitutes your acceptance of the updated policy.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>10. Contact Us</h2>
          <div className="legal-card">
            <p>If you have any questions about this Privacy Policy, please contact us:</p>
            <ul>
              <li>Email: <a href="mailto:heyeveyka@gmail.com" className="legal-link">heyeveyka@gmail.com</a></li>
              <li>Website: <a href="https://eveyka.online/contact" className="legal-link">eveyka.online/contact</a></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
