import React, { useState, useEffect } from 'react';

export const NoteModal = ({ initialNote, onSave, onClose }) => {
  const [note, setNote] = useState('');

  // 🌟 Sincroniza la nota si ya existía una
  useEffect(() => { setNote(initialNote || ''); }, [initialNote]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[70] p-4">
      <div className="bg-white rounded shadow-xl w-full max-w-lg flex flex-col animate-in zoom-in-95">
        <div className="p-4 border-b border-gray-200">
            <h3 className="text-lg font-bold text-gray-800">Add Customer Note</h3>
        </div>
        <div className="p-4">
          <textarea 
            autoFocus 
            value={note} 
            onChange={(e) => setNote(e.target.value)} 
            placeholder="Type note here..."
            className="w-full h-32 p-3 bg-gray-50 border border-gray-300 rounded outline-none focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] resize-none text-sm text-gray-800" 
          />
        </div>
        <div className="p-3 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-5 py-2 bg-white border border-gray-300 text-gray-700 font-bold rounded hover:bg-gray-100">Discard</button>
          <button type="button" onClick={() => onSave(note)} className="px-5 py-2 bg-[#714B67] text-white font-bold rounded hover:bg-[#5C3D54]">Save Note</button>
        </div>
      </div>
    </div>
  );
};