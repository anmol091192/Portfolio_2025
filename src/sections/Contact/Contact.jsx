import { useState } from 'react';
import emailjs from '@emailjs/browser';
import { getPersonalInfo, getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';
import { scrollToSection } from '../../utils/scrollToSection';
import { KeepFlying } from '../../game/GameLauncher';

const EMPTY = { name: '', email: '', subject: '', message: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Pre-filled mailto link: the fallback when EmailJS is unavailable. */
export const buildMailto = ({ name, email, subject, message }, to = getPersonalInfo().email) => {
  const s = encodeURIComponent(`Portfolio Contact: ${subject}`);
  const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}`);
  return `mailto:${to}?subject=${s}&body=${body}`;
};

/** The validation message for a submission, or null when it is valid. */
export const validate = (data, messages = getSectionData('contact').form.errors) => {
  if (Object.keys(EMPTY).some((k) => !data[k]?.trim())) return messages.required;
  if (!EMAIL_RE.test(data.email)) return messages.invalidEmail;
  return null;
};

const Contact = () => {
  const contact = getSectionData('contact');
  const personal = getPersonalInfo();
  const labels = contact.form.fields;
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);
  // { href, message }: the mailto fallback and why it is offered.
  const [mailto, setMailto] = useState(null);
  const [sending, setSending] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setMailto(null);

    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }

    // Vite only exposes VITE_-prefixed variables to the browser bundle.
    const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
    const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
    const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

    if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY) {
      // A deploy without the env vars must still let visitors reach out:
      // go straight to the mailto fallback instead of a doomed request.
      console.warn('EmailJS is not configured (VITE_EMAILJS_* missing); offering mailto instead.');
      setMailto({ href: buildMailto(form), message: contact.form.unavailable });
      return;
    }

    setSending(true);
    try {
      await emailjs.send(
        SERVICE_ID,
        TEMPLATE_ID,
        {
          from_name: form.name,
          from_email: form.email,
          to_email: personal.email,
          subject: form.subject,
          message: form.message,
          reply_to: form.email,
        },
        PUBLIC_KEY
      );
      setStatus(contact.form.successMessage);
      setForm(EMPTY);
    } catch (err) {
      console.error('Error sending email:', err);
      setMailto({ href: buildMailto(form), message: contact.form.failed });
    } finally {
      setSending(false);
    }
  };

  const field = (id, label, props = {}) => (
    <label htmlFor={id}>
      {label}
      <input id={id} name={id} value={form[id]} onChange={onChange} required {...props} />
    </label>
  );

  return (
    <StageSection id="contact" flame="deep" aside={<KeepFlying />}>
      <p className="eyebrow">{stageEyebrow('contact')}</p>
      <h2 className="stage__title" id="contact-title">
        {contact.headline}
      </h2>
      <p className="stage__lead" style={{ color: 'var(--muted)' }}>
        {contact.subtitle}
      </p>

      <nav className="quick-links" aria-label="Contact links">
        <a className="glass" href={`mailto:${personal.email}`}>
          {contact.links.email}
        </a>
        <a className="glass" href={personal.resume} download>
          {contact.links.resume}
        </a>
        <a className="glass" href={personal.linkedin} target="_blank" rel="noopener noreferrer">
          {contact.links.linkedin}
        </a>
        <a className="glass" href={personal.github} target="_blank" rel="noopener noreferrer">
          {contact.links.github}
        </a>
      </nav>

      <form className="form" onSubmit={onSubmit} aria-labelledby="contact-form-title">
        <h3 id="contact-form-title" className="card__title" style={{ margin: 0 }}>
          {contact.form.title}
        </h3>
        {error && (
          <div role="alert" className="notice notice--error">
            {error}
          </div>
        )}
        {status && (
          <div role="status" className="notice notice--ok">
            {status}
          </div>
        )}
        {mailto && (
          <div role="alert" className="notice notice--warn">
            {mailto.message} <a href={mailto.href}>{personal.email}</a>.
          </div>
        )}
        <div className="form__row">
          {field('name', labels.name, { type: 'text', autoComplete: 'name' })}
          {field('email', labels.email, { type: 'email', autoComplete: 'email' })}
        </div>
        {field('subject', labels.subject, { type: 'text' })}
        <label htmlFor="message">
          {labels.message}
          <textarea id="message" name="message" rows="4" value={form.message} onChange={onChange} required />
        </label>
        <div className="form__footer">
          <button type="submit" className="btn btn--primary" disabled={sending}>
            {sending ? contact.form.sending : contact.form.submitButton}
          </button>
          <button type="button" className="text-btn" onClick={() => scrollToSection('home')}>
            {contact.relaunch} <span aria-hidden="true">↺</span>
          </button>
        </div>
      </form>
    </StageSection>
  );
};

export default Contact;
