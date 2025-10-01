import React, { useState, useEffect } from 'react';
import Modal from './Modal.tsx';
import { getSecureFileUrl } from '../data/api.ts';

interface ImageGalleryModalProps {
    isOpen: boolean;
    onClose: () => void;
    images: { name: string; storageKey: string }[];
    startIndex?: number;
}

const ImageGalleryModal: React.FC<ImageGalleryModalProps> = ({ isOpen, onClose, images, startIndex = 0 }) => {
    const [currentIndex, setCurrentIndex] = useState(startIndex);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setCurrentIndex(startIndex);
        }
    }, [isOpen, startIndex]);

    useEffect(() => {
        if (!isOpen || images.length === 0) {
            return;
        }

        let isMounted = true;
        const currentImage = images[currentIndex];
        setIsLoading(true);
        setImageUrl(null);

        getSecureFileUrl(currentImage.storageKey)
            .then(url => {
                if (isMounted) {
                    setImageUrl(url);
                }
            })
            .catch(err => console.error("Error loading image for gallery", err))
            .finally(() => {
                if (isMounted) {
                    setIsLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [isOpen, currentIndex, images]);

    const goToPrevious = (e: React.MouseEvent) => {
        e.stopPropagation();
        setCurrentIndex(prevIndex => (prevIndex === 0 ? images.length - 1 : prevIndex - 1));
    };

    const goToNext = (e: React.MouseEvent) => {
        e.stopPropagation();
        setCurrentIndex(prevIndex => (prevIndex === images.length - 1 ? 0 : prevIndex + 1));
    };

    const currentImageName = images[currentIndex]?.name || 'Image';
    const modalTitle = images.length > 0 ? `${currentImageName} (${currentIndex + 1} of ${images.length})` : 'Image Viewer';

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={modalTitle}>
            <div className="relative w-full h-[70vh] flex items-center justify-center bg-slate-200 rounded-lg">
                {isLoading && (
                    <div className="spinner"></div>
                )}
                {!isLoading && imageUrl && (
                    <img src={imageUrl} alt={currentImageName} className="max-w-full max-h-full object-contain" />
                )}
                 {!isLoading && !imageUrl && (
                    <div className="text-center text-red-500">
                        <i className="fas fa-exclamation-triangle text-2xl mb-2"></i>
                        <p>Image could not be loaded.</p>
                    </div>
                )}

                {images.length > 1 && (
                    <>
                        <button onClick={goToPrevious} className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 text-white rounded-full h-10 w-10 flex items-center justify-center hover:bg-black/60 transition-colors">
                            <i className="fas fa-chevron-left"></i>
                        </button>
                        <button onClick={goToNext} className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 text-white rounded-full h-10 w-10 flex items-center justify-center hover:bg-black/60 transition-colors">
                            <i className="fas fa-chevron-right"></i>
                        </button>
                    </>
                )}
            </div>
        </Modal>
    );
};

// Fix: Add default export for ImageGalleryModal component.
export default ImageGalleryModal;