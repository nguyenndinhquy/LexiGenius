import React from 'react';

const Footer = () => {
  return (
    <footer className="bg-surface/50 border-t border-border mt-auto backdrop-blur-sm">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
          {/* Brand and Copyright */}
          <div className="flex flex-col items-center md:items-start">
            <h3 className="text-xl font-bold text-primary-text mb-2">LexiGenius</h3>
            <p className="text-secondary-text text-sm">
              © 2025 LexiGenius. All rights reserved.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-semibold text-primary-text mb-3">Quick Links</h4>
            <ul className="space-y-2">
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Home</a></li>
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Flashcards</a></li>
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Vocabulary</a></li>
            </ul>
          </div>

          {/* Legal & Contact */}
          <div>
            <h4 className="font-semibold text-primary-text mb-3">Legal</h4>
            <ul className="space-y-2">
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Privacy Policy</a></li>
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Terms of Service</a></li>
              <li><a href="#" className="text-secondary-text hover:text-primary transition">Contact Us</a></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
