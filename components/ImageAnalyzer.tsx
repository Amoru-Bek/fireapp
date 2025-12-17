import React, { useState } from 'react';
import { analyzeImageForEnglish } from '../services/geminiService';

const ImageAnalyzer: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [analysis, setAnalysis] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Remove data URL prefix for API
        const base64Data = base64String.split(',')[1];
        setSelectedImage(base64String);
        setMimeType(file.type);
        handleAnalyze(base64Data, file.type);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async (base64Data: string, type: string) => {
    setLoading(true);
    setAnalysis('');
    try {
      const result = await analyzeImageForEnglish(base64Data, type);
      setAnalysis(result);
    } catch (error) {
      setAnalysis("An error occurred while analyzing the image. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 pb-24">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-3xl font-bold text-slate-800 mb-2">Snap & Learn</h2>
        <p className="text-slate-500 mb-6">Upload a photo to learn related English vocabulary.</p>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 mb-6">
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 hover:bg-slate-50 transition-colors cursor-pointer relative">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 text-slate-400 mb-2">
              <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
            </svg>
            <p className="text-slate-600 font-medium">Click to upload image</p>
          </div>
        </div>

        {selectedImage && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="mb-6 rounded-xl overflow-hidden bg-slate-100">
              <img src={selectedImage} alt="Uploaded" className="max-h-96 w-full object-contain mx-auto" />
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                <span className="mr-3 text-slate-600">Gemini is analyzing...</span>
              </div>
            ) : (
              <div className="prose prose-indigo max-w-none text-left">
                <h3 className="text-xl font-bold text-slate-800 mb-4">Analysis Results</h3>
                <div className="whitespace-pre-wrap text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {analysis}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageAnalyzer;