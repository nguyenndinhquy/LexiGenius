import React from 'react';

const Footer = () => {
  return (
    <footer className="bg-background border-t border-neutral mt-auto">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          
          {/* Copyright */}
          <p className="text-secondary-text text-sm">
            © 2025 LexiGenius. All rights reserved.
          </p>

          {/* Links Section */}
          <div className="flex items-center space-x-6">
            <a 
              href="#" 
              className="text-secondary-text hover:text-primary-text text-sm transition-colors duration-200"
            >
              Privacy Policy
            </a>
            <a 
              href="#" 
              className="text-secondary-text hover:text-primary-text text-sm transition-colors duration-200"
            >
              Terms of Service
            </a>
            <a 
              href="#" 
              className="text-secondary-text hover:text-primary-text text-sm transition-colors duration-200"
            >
              Contact
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
