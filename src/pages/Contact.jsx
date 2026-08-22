import React, { useState } from 'react';
import { ArrowRight, Check, AlertCircle, Loader2 } from 'lucide-react';
import { saveContactMessageInFirestore } from '../services/portfolioService';

export default function Contact() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('idle'); // 'idle' | 'success' | 'error'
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
      // 1. Save message in Firestore 'messages' collection
      await saveContactMessageInFirestore({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim()
      });

      // 2. Dispatch email to omkarjois2003@gmail.com via FormSubmit AJAX API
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
    <div className="w-full min-h-screen bg-black text-white pt-32 pb-20 px-6 md:px-12 lg:px-24 flex flex-col md:flex-row gap-16 lg:gap-32 animate-[fadeIn_1s_ease-out] overflow-y-auto">
      <div className="md:w-1/3 flex flex-col justify-start pt-12">
        <h1 className="text-3xl md:text-4xl font-light tracking-tight mb-6 uppercase">Inquiries</h1>
        <p className="text-white/50 text-sm font-light leading-relaxed mb-12">
          For print sales, commissions, or licensing, please reach out via email or the contact form. Let's create something meaningful.
        </p>
        <div className="space-y-4 text-[10px] tracking-[0.2em] uppercase text-white/50">
          <a href="mailto:omkarjois2003@gmail.com" className="block hover:text-white transition-colors w-max">omkarjois2003@gmail.com</a>
          <a href="https://www.instagram.com/omkarjoisphotography/" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">Instagram</a>
          <a href="https://www.youtube.com/@omkarjois1554" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">YouTube</a>
          <a href="https://wa.me/918088202741" target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors w-max">WhatsApp: +91 8088202741</a>
        </div>
      </div>

      <div className="md:w-2/3 md:pl-16 lg:pl-32 pt-12 border-t md:border-t-0 md:border-l border-white/10">
        <form className="flex flex-col gap-10" onSubmit={handleSubmit}>
          <div className="flex flex-col md:flex-row gap-10">
            <input 
              type="text" 
              placeholder="Name" 
              required 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-transparent border-b border-white/20 pb-4 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
            />
            <input 
              type="email" 
              placeholder="Email" 
              required 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-transparent border-b border-white/20 pb-4 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
            />
          </div>
          <input 
            type="text" 
            placeholder="Subject" 
            required 
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full bg-transparent border-b border-white/20 pb-4 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30" 
          />
          <textarea 
            placeholder="Message" 
            required 
            rows="4" 
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full bg-transparent border-b border-white/20 pb-4 text-sm font-light focus:outline-none focus:border-white transition-colors placeholder-white/30 resize-none"
          />
          
          {submitStatus === 'success' && (
            <div className="bg-white/5 border border-white/20 p-4 rounded text-xs text-white flex items-center gap-3 animate-[fadeIn_0.5s]">
              <Check className="w-4 h-4 text-green-400" />
              <span>Thank you! Your message has been sent successfully to Omkar Jois.</span>
            </div>
          )}

          {submitStatus === 'error' && (
            <div className="bg-red-500/10 border border-red-500/30 p-4 rounded text-xs text-red-400 flex items-center gap-3">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="self-start mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white border-b border-white/30 pb-2 hover:border-white hover:pr-4 transition-all flex items-center gap-2 group cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Sending Message...
              </>
            ) : (
              <>
                Submit
                <ArrowRight className="w-3 h-3 opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-2 transition-all" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
