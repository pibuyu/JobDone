import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { parseISO } from 'date-fns';
import { DayPicker } from 'react-day-picker';
import { zhCN } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import type { TaskPriority } from './types';
import { localDate, normalizePriority, releaseDateLabel, releaseDateUrgency, shouldCommitEnter } from './taskMetadata';

export interface TaskDraft {
  text: string;
  priority: TaskPriority;
  releaseDate?: string;
}

const PRIORITIES: TaskPriority[] = ['P0', 'P1', 'P2'];
const PRIORITY_LABELS = { P0: '紧急', P1: '重要', P2: '普通' };

export function PriorityField({ value, onChange, label, disabled = false, expanded = false }: {
  value: TaskPriority;
  onChange: (value: TaskPriority) => void;
  label: string;
  disabled?: boolean;
  expanded?: boolean;
}) {
  if (expanded) return (
    <div className="priority-options" role="group" aria-label={label}>
      {PRIORITIES.map((priority) => (
        <button type="button" key={priority} className={`priority-${priority}`} aria-pressed={value === priority}
          onClick={() => onChange(priority)} disabled={disabled}>
          {priority} {PRIORITY_LABELS[priority]}
        </button>
      ))}
    </div>
  );
  return (
    <select className={`priority-select priority-${value}`} value={value} aria-label={label}
      title={`${label}：${value} ${PRIORITY_LABELS[value]}`} disabled={disabled}
      onChange={(event) => onChange(normalizePriority(event.target.value))}>
      {PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
    </select>
  );
}

export function ReleaseDateField({ value, onChange, label, text, disabled = false, urgency, icon = false }: {
  value?: string;
  onChange: (value: string | undefined) => void;
  label: string;
  text: string;
  disabled?: boolean;
  urgency?: ReturnType<typeof releaseDateUrgency>;
  icon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 8, top: 36 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const description = urgency
    ? urgency.overdue ? `已逾期 ${-urgency.days} 天` : urgency.days === 0 ? '今天' : `剩余 ${urgency.days} 天`
    : undefined;

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  useLayoutEffect(() => {
    if (!open) return;
    function positionPanel() {
      const anchor = buttonRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!anchor || !panel) return;
      setPosition({
        left: Math.max(8, Math.min(anchor.left, window.innerWidth - panel.width - 8)),
        top: Math.max(34, Math.min(anchor.bottom + 5, window.innerHeight - panel.height - 8)),
      });
    }
    function dismiss(event: PointerEvent) {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    }
    const close = () => setOpen(false);
    positionPanel();
    window.addEventListener('resize', positionPanel);
    window.addEventListener('blur', close);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('scroll', positionPanel, true);
    return () => {
      window.removeEventListener('resize', positionPanel);
      window.removeEventListener('blur', close);
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('scroll', positionPanel, true);
    };
  }, [open]);

  function select(value: string | undefined) {
    onChange(value);
    setOpen(false);
    buttonRef.current?.focus();
  }

  // Keep the calendar in its owning dialog's focus scope when editing a task.
  const portalRoot = buttonRef.current?.closest('dialog') || buttonRef.current?.closest('.app');
  return (
    <>
      <button type="button" ref={buttonRef} className={`date-field ${urgency?.overdue ? 'date-overdue' : ''}`}
        style={{ color: urgency?.color }} data-date-tier={urgency?.tier}
        aria-label={label} aria-description={description}
        title={[value ? `${label}：${value}` : label, description].filter(Boolean).join('，')} aria-haspopup="dialog"
        aria-expanded={open} aria-controls={open ? dialogId : undefined} disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}>
        {icon && <CalendarDays size={13} aria-hidden="true" />}{text && <span>{text}</span>}
      </button>
      {open && portalRoot && createPortal(
        <div id={dialogId} className="calendar-panel" ref={panelRef} style={position} role="dialog" aria-label={label}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault(); event.stopPropagation(); setOpen(false); buttonRef.current?.focus();
            }
          }}>
          <DayPicker mode="single" selected={value ? parseISO(value) : undefined}
            defaultMonth={value ? parseISO(value) : new Date()} locale={zhCN} weekStartsOn={1}
            fixedWeeks showOutsideDays navLayout="around" autoFocus
            labels={{ labelNext: () => '下个月', labelPrevious: () => '上个月' }}
            components={{ Chevron: ({ orientation, className }) => orientation === 'left'
              ? <ChevronLeft size={15} className={className} aria-hidden="true" />
              : <ChevronRight size={15} className={className} aria-hidden="true" /> }}
            onSelect={(_selected, day) => select(localDate(day))} />
          <div className="calendar-footer"><span>{value || '未设日期'}</span>
            <button type="button" className="link-btn" onClick={() => select(undefined)}>清除日期</button>
          </div>
        </div>, portalRoot)}
    </>
  );
}

export function TaskEditor({ initialValue, visible, isChild, onSave, onCancel }: {
  initialValue: TaskDraft;
  visible: boolean;
  isChild: boolean;
  onSave: (draft: TaskDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initialValue);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (visible) { dialog.showModal(); inputRef.current?.focus(); }
    else dialog.close();
    return () => dialog.close();
  }, [visible]);

  function save() {
    const text = draft.text.trim();
    if (text) onSave({ ...draft, text });
  }

  return (
    <dialog className="task-editor" ref={dialogRef} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <form onSubmit={(event) => event.preventDefault()}>
        <header className="editor-heading"><h3 id={titleId}>{isChild ? '添加子待办' : '编辑事项'}</h3>
          <button className="ico-btn" type="button" onClick={onCancel} title="取消编辑" aria-label="取消编辑"><X size={16} /></button>
        </header>
        <label className="editor-field">事项
          <input ref={inputRef} value={draft.text} autoFocus autoComplete="off"
            onChange={(event) => setDraft((previous) => ({ ...previous, text: event.target.value }))}
            onKeyDown={(event) => { if (shouldCommitEnter(event)) { event.preventDefault(); save(); } }} />
        </label>
        <div className="editor-field"><span>优先级</span>
          <PriorityField value={draft.priority} label="事项优先级" expanded
            onChange={(priority) => setDraft((previous) => ({ ...previous, priority }))} />
        </div>
        <div className="editor-field"><span>日期</span>
          <ReleaseDateField value={draft.releaseDate} label="事项上线日期" disabled={!visible} icon
            text={draft.releaseDate ? releaseDateLabel(draft.releaseDate, localDate()) : '未设置'}
            onChange={(releaseDate) => setDraft((previous) => ({ ...previous, releaseDate }))} />
        </div>
        <footer className="editor-footer">
          <button type="button" className="editor-cancel" onClick={onCancel}>取消</button>
          <button type="button" className="editor-save" onClick={save} disabled={!draft.text.trim()}><Check size={14} />保存</button>
        </footer>
      </form>
    </dialog>
  );
}
