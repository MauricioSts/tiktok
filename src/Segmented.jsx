import { useId } from 'react';
import { motion } from 'motion/react';

export default function Segmented({ label, options, value, onChange, small }) {
  const id = useId();
  return (
    <div className={'seg' + (small ? ' small' : '')} role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {v === value && <motion.i layoutId={id} transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }} />}
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}
