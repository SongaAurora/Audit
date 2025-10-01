import React, { useState, useEffect } from 'react';
import { getSecureFileUrl } from '../data/api.ts';

export const ImageThumbnail: React.FC<{ image: { storageKey: string, name: string }, onClick: () => void, className?: string }> = ({ image, onClick, className = "h-16 w-16 object-cover rounded-md border cursor-pointer bg-slate-100" }) => {
    const [url, setUrl] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        setUrl('');
        
        getSecureFileUrl(image.storageKey).then(secureUrl => {
            if (isMounted) {
                setUrl(secureUrl);
            }
        }).catch(err => {
            console.error("Failed to load thumbnail image", err);
        }).finally(() => {
            if (isMounted) {
                setLoading(false);
            }
        });

        return () => { isMounted = false; };
    }, [image.storageKey]);

    if (loading) {
        return (
            <div className={`${className} flex items-center justify-center`} onClick={onClick}>
                <div className="w-5 h-5 border-2 border-slate-300 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!url) {
        return (
             <div className={`${className} flex items-center justify-center text-red-500 text-xs text-center`} onClick={onClick}>
                <i className="fas fa-exclamation-triangle"></i>
            </div>
        )
    }

    return <img src={url} alt={image.name} className={className} onClick={onClick} />;
};