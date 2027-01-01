// StatusSegmentedToggle: toggle lever for binary admin status controls.
// Lever track is green when on and red when off, with a sliding knob and a
// text label beside it. (Component name kept for existing call sites.)

import '@/styles/components/common/StatusSegmentedToggle.css';

export default function StatusSegmentedToggle({
  isOn,
  onToggle,
  onLabel = 'Active',
  offLabel = 'Inactive',
  disabled = false,
  ariaLabel,
}) {
  return (
    <span className="status-toggle-lever-wrap">
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={onToggle}
        className={`status-toggle-lever${isOn ? ' is-on' : ''}`}
      >
        <span className={`status-toggle-knob${isOn ? ' is-on' : ''}`} />
      </button>
      <span className={`status-toggle-label${isOn ? ' is-on' : ''}`}>
        {isOn ? onLabel : offLabel}
      </span>
    </span>
  );
}
