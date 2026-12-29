type DetailsStat = {
  label: string;
  value: number | string;
  tone?: 'success';
  /** Makes the count a button that opens what it counts. */
  onClick?: () => void;
};

export function DetailsStats({ items }: { items: DetailsStat[] }) {
  return (
    <ul className="chat-details-stats">
      {items.map(item => {
        const body = (
          <>
            <span className="chat-stat-value" data-tone={item.tone}>
              {item.value}
            </span>
            <span className="chat-stat-label">{item.label}</span>
          </>
        );
        return (
          <li key={item.label}>
            {item.onClick ? (
              <button type="button" onClick={item.onClick}>
                {body}
              </button>
            ) : (
              <div>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
