import React, { useState } from 'react';
import { Users, Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function OperariosModal({ isOpen, onClose }) {
  const { operarios, addOperario, renameOperario, deleteOperario } = useApp();
  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState(null);
  const [editValue, setEditValue] = useState('');

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const ok = addOperario(newName);
    if (ok) setNewName('');
  };

  const handleStartEdit = (name) => {
    setEditingName(name);
    setEditValue(name);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingName) return;
    const ok = renameOperario(editingName, editValue);
    if (ok || editValue.trim() === editingName) {
      setEditingName(null);
      setEditValue('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Gestionar Operarios
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personal de taller disponible para Operario y Ayudante
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              placeholder="Ej. Marcos, Lucas, Cristian..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 shadow-md shadow-emerald-500/20 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Agregar
            </button>
          </form>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19]/60">
            {operarios.map((name) => {
              const isEditing = editingName === name;
              return (
                <div
                  key={name}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  {isEditing ? (
                    <form onSubmit={handleSaveEdit} className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161E2E] border border-emerald-500 text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer"
                        title="Guardar nombre"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingName(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        title="Cancelar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(name)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                          title="Renombrar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOperario(name)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Eliminar de la lista"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {operarios.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                Todavía no cargaste operarios. Agregá los nombres del taller arriba para elegirlos en los desplegables.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
