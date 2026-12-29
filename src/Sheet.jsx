import { useEffect, useRef, useState } from 'react';
import { motion, useDragControls, useReducedMotion } from 'motion/react';
import { FIELDS, METRICS, fmtDate, num, parseCount, today, validDate } from './data.js';

const EMPTY = { followers: '', likes: '', videos: '' };
const textOf = r => Object.fromEntries(FIELDS.map(f => [f, num(r[f])]));

/* editing: data do dia aberto pelo histórico, ou null para um registro novo */
export default function Sheet({ records, editing, onSave, onDelete, onClose }) {
  const at = date => records.find(r => r.date === date);
  const [date, setDate] = useState(editing ?? today());
  const [values, setValues] = useState(() => { const r = at(editing ?? today()); return r ? textOf(r) : EMPTY; });
  const [autofilled, setAutofilled] = useState(() => !!at(editing ?? today()));
  const [errors, setErrors] = useState({});
  const dialog = useRef(null), inputs = useRef({});
  const drag = useDragControls(), calm = useReducedMotion();

  useEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
    inputs.current.followers.focus({ preventScroll: true });
    return () => el.close();
  }, []);

  const changeDate = next => {
    setDate(next);
    setErrors(e => ({ ...e, date: null }));
    if (editing) return;
    const r = at(next);
    if (r) { setValues(textOf(r)); setAutofilled(true); }
    else if (autofilled) { setValues(EMPTY); setAutofilled(false); }
  };
  const changeValue = (f, text) => {
    setValues(v => ({ ...v, [f]: text }));
    setErrors(e => ({ ...e, [f]: null }));
    setAutofilled(false);
  };
  const submit = e => {
    e.preventDefault();
    const found = {}, rec = { date };
    if (!validDate(date)) found.date = 'Escolha um dia.';
    else if (date > today()) found.date = 'Esse dia ainda não chegou.';
    else if (editing && date !== editing && at(date)) found.date = 'Já existe um registro nesse dia.';
    for (const f of FIELDS) {
      rec[f] = parseCount(values[f]);
      if (rec[f] === null) found[f] = values[f].trim() ? 'Use o número completo, como 12.345.' : 'Preencha este número.';
    }
    setErrors(found);
    const bad = ['date', ...FIELDS].find(f => found[f]);
    if (bad) inputs.current[bad].focus();
    else onSave(rec, editing);
  };

  const row = (f, label, input) => (
    <div className="field">
      <label htmlFor={f}>{label}</label>
      {input}
      {errors[f] && <p className="error" id={f + '-error'}>{errors[f]}</p>}
    </div>
  );
  const common = f => ({
    id: f, ref: el => { inputs.current[f] = el; },
    'aria-invalid': !!errors[f], 'aria-describedby': errors[f] ? f + '-error' : undefined
  });

  return (
    <motion.dialog ref={dialog} className="sheet-layer" aria-labelledby="sheet-title"
      onCancel={e => { e.preventDefault(); onClose(); }} exit={{ opacity: 1 }}>
      <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.form className="sheet" onSubmit={submit} noValidate
        initial={calm ? { opacity: 0 } : { y: '100%' }} animate={calm ? { opacity: 1 } : { y: 0 }} exit={calm ? { opacity: 0 } : { y: '100%' }}
        transition={{ type: 'spring', duration: 0.45, bounce: 0.08 }}
        drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.03, bottom: 1 }}
        onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose(); }}>
        <header onPointerDown={e => { if (!e.target.closest('button')) drag.start(e); }}>
          <button type="button" className="pill" onClick={onClose}>Cancelar</button>
          <h2 id="sheet-title">{editing ? fmtDate(editing) : at(date) ? 'Atualizar dia' : 'Registrar dia'}</h2>
          <button className="pill main">Salvar</button>
        </header>
        <div className="group">
          {row('date', 'Dia', <input type="date" max={today()} value={date} onChange={e => changeDate(e.target.value)} {...common('date')} />)}
        </div>
        <div className="group">
          {FIELDS.map(f => (
            <div key={f}>{row(f, METRICS[f], <input inputMode="numeric" autoComplete="off" placeholder="0" value={values[f]}
              onChange={e => changeValue(f, e.target.value)}
              onBlur={() => { const n = parseCount(values[f]); if (n !== null) setValues(v => ({ ...v, [f]: num(n) })); }}
              {...common(f)} />)}</div>
          ))}
        </div>
        {editing && <div className="group"><button type="button" className="line danger" onClick={() => onDelete(editing)}>Excluir este dia</button></div>}
      </motion.form>
    </motion.dialog>
  );
}
