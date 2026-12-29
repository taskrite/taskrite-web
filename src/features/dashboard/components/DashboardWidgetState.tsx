import React from 'react';

export class WidgetBoundary extends React.Component<
  { children: React.ReactNode; message: string; resetKey?: unknown },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(previous: Readonly<{ resetKey?: unknown }>) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? (
      <div
        role="alert"
        className="flex h-full items-center justify-center rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
      >
        {this.props.message}
      </div>
    ) : (
      this.props.children
    );
  }
}

export function WidgetViewport({ children }: { children: (width: number, height: number) => React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 600, height: 220 });
  React.useLayoutEffect(() => {
    if (!ref.current) return;
    const update = () => {
      const rect = ref.current?.getBoundingClientRect();
      if (rect?.width && rect?.height)
        setSize(previous =>
          previous.width === Math.round(rect.width) && previous.height === Math.round(rect.height)
            ? previous
            : { width: Math.round(rect.width), height: Math.round(rect.height) },
        );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="h-full min-h-0 min-w-0">
      {children(size.width, size.height)}
    </div>
  );
}
