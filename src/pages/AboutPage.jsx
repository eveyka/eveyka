import { Sparkles, Eye, Heart, Zap } from 'lucide-react';

export default function AboutPage() {
  const features = [
    {
      icon: <Eye size={24} />,
      title: 'Curated Visuals',
      desc: 'Every piece of content on Eveyka is handpicked and curated for its aesthetic quality, ensuring only the most stunning visuals reach your feed.'
    },
    {
      icon: <Heart size={24} />,
      title: 'Made with Passion',
      desc: 'Eveyka is built by creators for creators. We pour our heart into every detail — from the interface design to the media curation process.'
    },
    {
      icon: <Sparkles size={24} />,
      title: 'Premium Experience',
      desc: 'Enjoy a distraction-free, cinematic viewing experience designed to let beautiful content shine. Dark mode, fluid animations, and immersive playback.'
    },
    {
      icon: <Zap size={24} />,
      title: 'Always Fast',
      desc: 'Built on Cloudflare\'s global network and optimized for speed. Content loads instantly with WebP compression and smart caching.'
    }
  ];

  return (
    <div className="legal-page">
      <div className="legal-hero about-hero">
        <div className="legal-icon-wrap">
          <Sparkles size={32} />
        </div>
        <h1 className="legal-title">About Eveyka</h1>
        <p className="legal-subtitle">A premium aesthetic media experience</p>
      </div>

      <div className="legal-content">
        <div className="legal-card about-intro-card">
          <p className="legal-intro">
            <strong>Eveyka</strong> is a premium aesthetic media platform — a curated space where visual art, cinematic photography, and exclusive content come together in one beautifully designed experience.
          </p>
          <p style={{ marginTop: '12px', color: 'var(--text-secondary)', lineHeight: '1.7' }}>
            We believe that great content deserves a great stage. Eveyka provides creators and their audience with an intimate, distraction-free environment to share and discover stunning visual content.
          </p>
        </div>

        <div className="about-features-grid">
          {features.map((feature, i) => (
            <div className="about-feature-card" key={i}>
              <div className="about-feature-icon">{feature.icon}</div>
              <h3 className="about-feature-title">{feature.title}</h3>
              <p className="about-feature-desc">{feature.desc}</p>
            </div>
          ))}
        </div>

        <div className="legal-section">
          <h2>Our Mission</h2>
          <div className="legal-card">
            <p>Eveyka was created with a simple belief: <em>beautiful content deserves a beautiful home</em>. In a world flooded with low-quality feeds and cluttered interfaces, we set out to build a space that feels premium, personal, and curated.</p>
            <p style={{ marginTop: '12px' }}>Our mission is to provide an exclusive media experience where every image tells a story and every video immerses you in a world of artistry.</p>
          </div>
        </div>

        <div className="legal-section">
          <h2>Content Standards</h2>
          <div className="legal-card">
            <p>All content on Eveyka is carefully reviewed to meet our quality and community standards. We are committed to providing a safe, respectful, and inspiring environment for all users.</p>
            <ul>
              <li>All media is original or properly licensed</li>
              <li>Content is reviewed for quality and community guidelines</li>
              <li>We maintain a zero-tolerance policy for harmful content</li>
              <li>User privacy and data security are our top priorities</li>
            </ul>
          </div>
        </div>
        <div className="legal-section">
          <h2>Get in Touch</h2>
          <div className="legal-card">
            <p>Have questions, feedback, or partnership inquiries? We'd love to hear from you.</p>
            <p style={{ marginTop: '12px' }}>
              📧 <a href="mailto:heyeveyka@gmail.com" className="legal-link">heyeveyka@gmail.com</a><br />
              🌐 <a href="https://eveyka.online/contact" className="legal-link">eveyka.online/contact</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
