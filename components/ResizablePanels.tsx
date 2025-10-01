import React, { useState, useRef, useEffect, useCallback } from 'react';

const ResizablePanels: React.FC<{ left: React.ReactNode; right: React.ReactNode }> = ({ left, right }) => {
    const [leftWidth, setLeftWidth] = useState(50);
    const containerRef = useRef<HTMLDivElement>(null);
    const isResizing = useRef(false);

    const handleMouseDown = (e: React.MouseEvent) => {
        e.preventDefault();
        isResizing.current = true;
        document.body.style.cursor = 'col-resize';
    };

    const handleMouseUp = useCallback(() => {
        isResizing.current = false;
        document.body.style.cursor = 'default';
    }, []);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!isResizing.current || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const newLeftWidth = ((e.clientX - rect.left) / rect.width) * 100;
        if (newLeftWidth > 20 && newLeftWidth < 80) setLeftWidth(newLeftWidth);
    }, []);

    useEffect(() => {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [handleMouseMove, handleMouseUp]);

    return (
        <div ref={containerRef} className="flex h-full w-full">
            <div style={{ width: `${leftWidth}%` }} className="h-full overflow-hidden pr-1.5">{left}</div>
            <div onMouseDown={handleMouseDown} className="w-2.5 cursor-col-resize bg-slate-200 hover:bg-blue-500 transition-colors h-full flex-shrink-0 flex items-center justify-center">
                 <div className="w-1 h-8 bg-slate-400 rounded-full"></div>
            </div>
            <div style={{ width: `calc(${100 - leftWidth}% - 10px)` }} className="h-full overflow-hidden">{right}</div>
        </div>
    );
};

export default ResizablePanels;