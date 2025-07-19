import React from 'react';

interface ModelLoadingDisplayProps {
    progress?: string;
}

const ModelLoadingDisplay: React.FC<ModelLoadingDisplayProps> = ({ progress }) => {
    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'white',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            fontFamily: 'monospace'
        }}>
            <div style={{
                border: '2px solid black',
                padding: '2rem',
                backgroundColor: 'white',
                textAlign: 'center',
                minWidth: '300px'
            }}>
                <div style={{
                    marginBottom: '1rem',
                    fontSize: '1.2rem',
                    letterSpacing: '0.1em'
                }}>
                    LOADING MODEL
                </div>

                <div style={{
                    width: '200px',
                    height: '4px',
                    border: '1px solid black',
                    margin: '1rem auto',
                    position: 'relative',
                    backgroundColor: 'white'
                }}>
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        height: '100%',
                        backgroundColor: 'black',
                        width: '100%',
                        animation: 'loading 2s ease-in-out infinite'
                    }} />
                </div>

                {progress && (
                    <div style={{
                        fontSize: '0.8rem',
                        color: '#666',
                        marginTop: '1rem',
                        maxWidth: '250px',
                        wordWrap: 'break-word'
                    }}>
                        {progress}
                    </div>
                )}
            </div>

            <style>{`
        @keyframes loading {
          0%, 100% { transform: scaleX(0.3); }
          50% { transform: scaleX(1); }
        }
      `}</style>
        </div>
    );
};

export default ModelLoadingDisplay;