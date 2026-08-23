import React, { useState } from 'react';
import { ArrowRight, Check, AlertCircle, Loader2 } from 'lucide-react';
import { saveContactMessageInFirestore } from '../services/portfolioService';
import SEO from '../components/common/SEO';

export default function Contact() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('idle');
    setErrorMessage('');

    try {
      await saveContactMessageInFirestore({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim()
      });

      try {
        await fetch('https://formsubmit.co/ajax/omkarjois2003@gmail.com', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            subject: subject.trim(),
            message: message.trim(),
            _subject: `[Portfolio Inquiry] ${subject.trim()}`
          })
        });
      } catch (err) {
        console.warn("FormSubmit notification warning:", err);
      }

      setSubmitStatus('success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      console.error(err);
      setSubmitStatus('error');
      setErrorMessage('Failed to send message. Please try again or email directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#050505] text-white pt-[calc(env(safe-area-inset-top)+5.5rem)] pb-20 px-6 md:px-12 lg:px-24 flex flex-col md:flex-row gap-12 lg:gap-24 animate-[fadeIn_0.8s_ease-out] overflow-y-auto">
      <SEO 
        title="Contact & Inquiries" 
        description="Get in touch with Omkar Jois for fine art print sales, commercial commissions, licensing, or media inquiries." 
        path="/contact" 
      />
      <div className="md:w-5/12 flex flex-col justify-start pt-8">
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-light text-white tracking-tight mb-4">
          Inquiries.
        </h1>
        <p className="text-white/50 text-xs md:text-sm font-light leading-relaxed mb-10">
          For print sales, commercial commissions, licensing, or media inquiries, please reach out via email or the contact form.
        </p>
        <div className="space-y-4 text-[10px] font-mono tracking-[0.25em] uppercase text-white/50 border-t border-white/10 pt-8">
          <a href="mailto:omkarjois2003@gmail.com" className="block hover:text-white transition-colors w-max">omkarjois2003@gmail.com</a>
          <a href="https://www.instagram.com/omkarjoisphotography/" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">Instagram</a>
          <a href="https://www.youtube.com/@omkarjois1554" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">YouTube</a>
          <a href="https://wa.me/918088202741" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">WhatsApp: +91 8088202741</a>
        </div>
      </div>

      <div className="md:w-7/12 md:pl-12 pt-8 border-t md:border-t-0 md:border-l border-white/10">
        <form className="flex flex-col gap-8" onSubmit={handleSubmit}>
          <div className="flex flex-col md:flex-row gap-8">
            <input 
              type="text" 
              placeholder="Name" 
              required 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-transparent border-b border-white/20 pb-3 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
            />
            <input 
              type="email" 
              placeholder="Email" 
              required 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-transparent border-b border-white/20 pb-3 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
            />
          </div>
          <input 
            type="text" 
            placeholder="Subject" 
            required 
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full bg-transparent border-b border-white/20 pb-3 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
          />
          <textarea 
            placeholder="Message" 
            required 
            rows="4" 
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full bg-transparent border-b border-white/20 pb-3 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30 resize-none"
          />
          
          {submitStatus === 'success' && (
            <div className="bg-white/5 border border-white/20 p-4 rounded-xl text-xs font-mono text-white flex items-center gap-3 animate-[fadeIn_0.3s]">
              <Check className="w-4 h-4 text-green-400" />
              <span>Thank you! Your message has been sent successfully to Omkar Jois.</span>
            </div>
          )}

          {submitStatus === 'error' && (
            <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl text-xs font-mono text-red-400 flex items-center gap-3">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="self-start mt-2 border border-white/20 bg-white/5 hover:bg-white hover:text-black text-white px-6 py-3 rounded-full text-[10px] font-mono tracking-[0.2em] uppercase transition-all duration-300 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <span>Submit Message</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

