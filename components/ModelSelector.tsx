import React, { useState, useEffect } from 'react';

export interface ModelOption {
  id: string;
  name: string;
  size: string;
  description: string;
  speed: number; // 1-5 stars
  creativity: number; // 1-5 stars
}

export const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: "Qwen2-0.5B-Instruct-q4f16_1-MLC",
    name: "Qwen2 0.5B",
    size: "400MB",
    description: "Ultra-fast, basic creativity",
    speed: 5,
    creativity: 2
  },
  {
    id: "TinyLlama-1.1B-Chat-v0.4-q4f16_1-MLC", 
    name: "TinyLlama 1.1B",
    size: "700MB",
    description: "Fast, decent creativity",
    speed: 4,
    creativity: 3
  },
  {
    id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    name: "Llama 3.2 1B",
    size: "800MB", 
    description: "Balanced speed & creativity",
    speed: 4,
    creativity: 4
  },
  {
    id: "gemma-2-2b-it-q4f16_1-MLC",
    name: "Gemma 2B",
    size: "1.6GB",
    description: "Google's creative model",
    speed: 3,
    creativity: 4
  },
  {
    id: "Phi-3-mini-4k-instruct-q4f32_1-MLC",
    name: "Phi-3 Mini",
    size: "2.2GB",
    description: "Excellent for creative tasks",
    speed: 2,
    creativity: 5
  }
];

interface ModelSelectorProps {
  currentModel: string;
  onModelChange: (modelId: string) => void;
  isLoading: boolean;
}

const ModelSelector: React.FC<ModelSelectorProps> = ({ 
  currentModel, 
  onModelChange, 
  isLoading 
}) => {
  const [isOpen, setIsOpen] = useState(false);
  
  const currentModelInfo = AVAILABLE_MODELS.find(m => m.id === currentModel);
  
  const renderStars = (count: number) => {
    return '★'.repeat(count) + '☆'.repeat(5 - count);
  };

  return (
    <div style={{ 
      position: 'relative', 
      marginBottom: '1rem',
      fontFamily: 'monospace'
    }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isLoading}
        style={{
          background: 'none',
          border: '1px solid black',
          padding: '0.5rem 1rem',
          cursor: isLoading ? 'not-allowed' : 'pointer',
          fontFamily: 'inherit',
          fontSize: '0.9rem',
          color: isLoading ? '#ccc' : 'black',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          minWidth: '200px',
          justifyContent: 'space-between'
        }}
      >
        <span>
          {currentModelInfo ? `${currentModelInfo.name} (${currentModelInfo.size})` : 'Select Model'}
        </span>
        <span>{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          backgroundColor: 'white',
          border: '1px solid black',
          borderTop: 'none',
          zIndex: 1000,
          maxHeight: '300px',
          overflowY: 'auto'
        }}>
          {AVAILABLE_MODELS.map((model) => (
            <button
              key={model.id}
              onClick={() => {
                onModelChange(model.id);
                setIsOpen(false);
              }}
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: 'none',
                borderBottom: '1px solid #eee',
                backgroundColor: model.id === currentModel ? '#f0f0f0' : 'white',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
                fontSize: '0.8rem'
              }}
            >
              <div style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>
                {model.name} - {model.size}
              </div>
              <div style={{ color: '#666', marginBottom: '0.25rem' }}>
                {model.description}
              </div>
              <div style={{ display: 'flex', gap: '1rem', fontSize: '0.7rem' }}>
                <span>Speed: {renderStars(model.speed)}</span>
                <span>Creativity: {renderStars(model.creativity)}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ModelSelector;