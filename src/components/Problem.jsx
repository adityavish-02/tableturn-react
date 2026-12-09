import { explain } from '../data/messages.js';
import Icon from './Icon.jsx';

/**
 * A refusal or error shown consistently across every screen.
 * `facts` is what the screen asked about (a table, a party, what was typed).
 */
export default function Problem({ answer, facts, children, compact = false }) {
  const normalized = answer?.body
    ? answer
    : { status: answer?.status ?? 500, body: answer ?? {} };
  const { title, text } = explain(normalized, facts);
  return (
    <div className={`problem${compact ? ' is-compact' : ''}`} role="alert">
      <span className="problem-icon"><Icon name="alert" size={compact ? 16 : 20} /></span>
      <div className="problem-body">
        <p className="problem-title">{title}</p>
        {text && <p className="problem-text">{text}</p>}
        {children}
      </div>
    </div>
  );
}
