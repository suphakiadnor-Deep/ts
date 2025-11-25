import React from 'react';

interface ProgressBarProps {
  score: number;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ score }) => {
  // Color transition based on score
  let colorClass = "bg-red-500";
  if (score >= 50) colorClass = "bg-yellow-500";
  if (score >= 80) colorClass = "bg-green-500";

  return (
    <div className="w-full bg-slate-200 rounded-full h-2.5 dark:bg-slate-700 mt-2">
      <div 
        className={`${colorClass} h-2.5 rounded-full transition-all duration-500 ease-out`} 
        style={{ width: `${score}%` }}
      ></div>
    </div>
  );
};

export default ProgressBar;