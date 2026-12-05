import { FileText } from 'lucide-react';

export default function TermsOfService() {
  return (
    <div className="legal-page">
      <div className="legal-hero">
        <div className="legal-icon-wrap">
          <FileText size={32} />
        </div>
        <h1 className="legal-title">Terms of Service</h1>
        <p className="legal-subtitle">Last updated: July 16, 2026</p>
      </div>

      <div className="legal-content">
        <div className="legal-card">
          <p className="legal-intro">
            Welcome to <strong>Eveyka</strong>. By accessing or using our platform at <a href="https://eveyka.online" className="legal-link">eveyka.online</a>, you agree to be bound by these Terms of Service. Please read them carefully before using our services.
          </p>
        </div>

        <div className="legal-section">
          <h2>1. Acceptance of Terms</h2>
          <div className="legal-card">
            <p>By accessing and using Eveyka, you confirm that you are at least 13 years of age and that you agree to these Terms of Service and our Privacy Policy. If you do not agree, please do not use our platform.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>2. Description of Service</h2>
          <div className="legal-card">
            <p>Eveyka is a premium aesthetic media platform that allows users to discover, view, and interact with curated visual content including images and videos. Some features may require account registration.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>3. User Accounts</h2>
          <div className="legal-card">
            <ul>
              <li>You are responsible for maintaining the confidentiality of your account credentials</li>
              <li>You agree to provide accurate and complete information when creating an account</li>
              <li>You are solely responsible for all activities that occur under your account</li>
              <li>You must notify us immediately of any unauthorized use of your account</li>
              <li>We reserve the right to suspend or terminate accounts that violate these terms</li>
            </ul>
          </div>
        </div>

        <div className="legal-section">
          <h2>4. Content Guidelines</h2>
          <div className="legal-card">
            <p>All content on Eveyka must comply with the following guidelines. You agree not to post or share content that:</p>
            <ul>
              <li>Is illegal, harmful, or violates any applicable laws</li>
              <li>Infringes on intellectual property rights of others</li>
              <li>Contains explicit adult content not permitted by our platform</li>
              <li>Harasses, threatens, or intimidates others</li>
              <li>Is spam, deceptive, or misleading</li>
              <li>Contains malware, viruses, or harmful code</li>
            </ul>
          </div>
        </div>

        <div className="legal-section">
          <h2>5. Intellectual Property</h2>
          <div className="legal-card">
            <p>All content, design, trademarks, and intellectual property on Eveyka are owned by Eveyka or our licensors. You may not copy, modify, distribute, or create derivative works without our express written permission.</p>
            <p>By uploading content to Eveyka (if applicable), you grant us a non-exclusive, worldwide, royalty-free license to use, display, and distribute that content on our platform.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>6. Advertising</h2>
          <div className="legal-card">
            <p>Eveyka may display third-party advertisements through Google AdSense and other advertising networks. These ads are served by external parties and are subject to their own terms and privacy policies. We do not endorse the products or services advertised.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>7. Disclaimer of Warranties</h2>
          <div className="legal-card">
            <p>Eveyka is provided "as is" and "as available" without warranties of any kind. We do not guarantee that our platform will be uninterrupted, error-free, or free of viruses or harmful components.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>8. Limitation of Liability</h2>
          <div className="legal-card">
            <p>To the maximum extent permitted by law, Eveyka and its team shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of our platform.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>9. Termination</h2>
          <div className="legal-card">
            <p>We reserve the right to terminate or suspend access to our platform at our sole discretion, without notice, for any reason including violation of these Terms of Service.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>10. Governing Law</h2>
          <div className="legal-card">
            <p>These Terms of Service are governed by and construed in accordance with applicable laws. Any disputes arising from these terms shall be resolved through binding arbitration or the appropriate courts.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>11. Changes to Terms</h2>
          <div className="legal-card">
            <p>We may modify these Terms of Service at any time. We will notify users of significant changes. Continued use of Eveyka after modifications constitutes acceptance of the updated terms.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>12. Contact Us</h2>
          <div className="legal-card">
            <p>For questions regarding these Terms of Service, please contact:</p>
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
