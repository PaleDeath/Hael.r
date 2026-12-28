import { useId, useRef, useState } from 'react';
import { ArrowRight, Eye, PenLine, Send } from 'lucide-react';
import type { NewPostInput } from '../../types/community';
import { topicsFrom } from './conversation';
import { Byline, VoicePick, type Voice } from './parts';

interface EditorProps {
  initialTitle?: string;
  reply?: string;
  autoFocus?: boolean;
  onSend: (input: NewPostInput, alias?: string) => Promise<void>;
}

export default function Editor({ initialTitle = '', reply, autoFocus, onSend }: EditorProps) {
  const id = useId();
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState('');
  const [topics, setTopics] = useState('');
  const [voice, setVoice] = useState<Voice>({ anonymous: true, name: null });
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = useRef<HTMLDivElement>(null);
  const max = reply ? 4000 : 10000;
  const tags = topicsFrom(topics);
  const topicError = tags.length > 5 ? 'Choose up to five topics.'
    : tags.some((t) => t.length > 24) ? 'Keep each topic to 24 characters or fewer.' : '';
  const ready = (reply || title.trim()) && content.trim() && !topicError &&
    (voice.anonymous || (voice.name && !voice.editing));

  const show = (preview: boolean) => {
    setReview(preview);
    setError('');
    requestAnimationFrame(() => {
      start.current?.focus({ preventScroll: true });
      start.current?.scrollIntoView({ block: 'start' });
    });
  };

  const send = async () => {
    if (!ready || !review || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSend(
        { title: title.trim(), content: content.trim(), tags, isAnonymous: voice.anonymous },
        voice.anonymous ? undefined : voice.name ?? undefined,
      );
      if (reply) {
        setContent('');
        setReview(false);
        setVoice({ anonymous: true, name: null });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(/^(Title|Content)\b/.test(message) ? message : 'That didn’t send. Your words are still here.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cm-editor" ref={start} tabIndex={-1} role="group" aria-label={review ? 'Preview' : reply || 'Write a post'}>
      {review ? (
        <div className="cm-preview">
          <p className="hp-part">Preview</p>
          <Byline anonymous={voice.anonymous} alias={voice.name} />
          {!reply && <h2 className="cm-subject">{title.trim()}</h2>}
          <p className="cm-text">{content.trim()}</p>
          {!!tags.length && <div className="cm-tags">{tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          <p className="pg-note">Anyone can read this {reply ? 'reply' : 'post'}. {voice.anonymous && 'Your name will be hidden. '}Public data includes your account ID.</p>
          {error && <p className="pg-error" role="alert">{error}</p>}
          <div className="pg-actions cm-review-actions">
            <button type="button" className="cm-inline" disabled={busy} onClick={() => show(false)}>
              <PenLine size={16} aria-hidden /> Edit
            </button>
            <button type="button" className="hp-button" onClick={send} disabled={busy}>
              {busy ? 'Sending…' : reply ? 'Send reply' : 'Publish post'} <Send size={17} aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <form className="cm-form" onSubmit={(e) => { e.preventDefault(); if (ready) show(true); }}>
          {!reply && (
            <div>
              <label className="pg-label" htmlFor={id + '-title'}>Title <span>{title.length} / 200</span></label>
              <input id={id + '-title'} required value={title} className="pg-input" maxLength={200}
                placeholder="What’s on your mind?" onChange={(e) => setTitle(e.target.value)} />
            </div>
          )}
          <div>
            <label className="pg-label" htmlFor={id}>{reply || 'Your post'} <span>{content.length} / {max}</span></label>
            <textarea id={id} className="pg-input" value={content} rows={reply ? 3 : 5} maxLength={max}
              autoFocus={autoFocus} required onChange={(e) => setContent(e.target.value)} aria-describedby={id + '-hint'} />
            <p id={id + '-hint'} className="pg-note">Anyone can read this. Leave out personal details.</p>
          </div>
          {!reply && (
            <div>
              <label className="pg-label" htmlFor={id + '-topics'}>Topics <span>Optional</span></label>
              <input id={id + '-topics'} className="pg-input" autoComplete="off" value={topics}
                placeholder="sleep, exams, family" onChange={(e) => setTopics(e.target.value)}
                aria-describedby={id + '-help'} aria-invalid={!!topicError} />
              <p id={id + '-help'} className={topicError ? 'pg-error' : 'pg-note'} aria-live="polite">
                {topicError || 'Separate up to five topics with commas.'}
              </p>
            </div>
          )}
          <VoicePick voice={voice} onChange={setVoice} />
          <div className="pg-actions">
            <button className="hp-button" type="submit" disabled={!ready}>
              {reply ? <Eye size={17} aria-hidden /> : null}
              Preview {reply ? 'reply' : 'post'}
              {!reply && <ArrowRight size={18} aria-hidden />}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
