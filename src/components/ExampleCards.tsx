import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { ExampleCardItem } from '../data/mockData';

interface ExampleCardsProps {
  cards: ExampleCardItem[];
  onSelectPrompt: (prompt: string) => void;
}

export const ExampleCards: React.FC<ExampleCardsProps> = ({
  cards,
  onSelectPrompt,
}) => {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const handleImageError = (id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="w-full space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] text-center mb-3">
        Try an example
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {cards.map((card) => {
          const hasError = imageErrors[card.id];
          return (
            <div
              key={card.id}
              onClick={() => onSelectPrompt(card.prompt)}
              className="group rounded-[5px] border border-[#ECECEC] bg-white overflow-hidden transition-all duration-200 hover:border-[#D4D4D4] hover:-translate-y-0.5 cursor-pointer shadow-2xs"
            >
              <div className="aspect-video w-full bg-[#F4F4F3] relative overflow-hidden flex items-center justify-center">
                {!hasError ? (
                  <img
                    src={card.imageUrl}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    onError={() => handleImageError(card.id)}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-[#9CA3AF] space-y-1">
                    <ImageIcon size={20} />
                    <span className="text-[10px]">Preview unavailable</span>
                  </div>
                )}
              </div>
              <div className="px-3 py-2.5 text-center text-xs font-medium text-[#171717] truncate bg-white">
                {card.title}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
