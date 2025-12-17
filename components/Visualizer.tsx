import React from 'react';

interface VisualizerProps {
  isActive: boolean;
  volume: number; // 0 to 100 roughly
}

const Visualizer: React.FC<VisualizerProps> = ({ isActive, volume }) => {
  // Create a few bars that react to volume
  const bars = [1, 2, 3, 4, 5];
  
  return (
    <div className="flex items-center justify-center gap-2 h-24">
      {bars.map((i) => {
        // Pseudo-random height variation based on volume
        const height = isActive ? Math.max(10, Math.min(100, volume * (0.5 + Math.random()))) : 10;
        
        return (
          <div
            key={i}
            className={`w-4 bg-indigo-500 rounded-full transition-all duration-75 ${isActive ? 'opacity-100' : 'opacity-30'}`}
            style={{ height: `${height}%` }}
          />
        );
      })}
    </div>
  );
};

export default Visualizer;