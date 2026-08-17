import React, { useState } from 'react';
import { useSafety } from '../context/SafetyContext';
import { Phone, User, Trash2, Edit2, Plus, UserPlus, Sparkles } from 'lucide-react';
import Modal from '../components/Modal';

export default function EmergencyContacts() {
  const { emergencyContacts, addContact, updateContact, deleteContact } = useSafety();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);

  // Form Fields State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("Friend");

  const handleOpenAdd = () => {
    setEditingContact(null);
    setName("");
    setPhone("");
    setRelation("Friend");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (contact) => {
    setEditingContact(contact);
    setName(contact.name);
    setPhone(contact.phone);
    setRelation(contact.relation);
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !phone) return;

    if (editingContact) {
      updateContact(editingContact.id, { name, phone, relation });
    } else {
      addContact({ name, phone, relation });
    }
    setIsModalOpen(false);
  };

  // Helper to pre-load demo contacts if list is empty
  const handlePreFillContacts = () => {
    const demo = [
      { name: "Mother", phone: "+91 98989 89898", relation: "Mother" },
      { name: "Rohan (Friend)", phone: "+91 97979 79797", relation: "Friend" },
      { name: "Sister", phone: "+91 96969 69696", relation: "Sister" }
    ];
    demo.forEach(c => addContact(c));
  };

  return (
    <div className="space-y-3">
      
      {/* Header with CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">SOS RESPONDERS</span>
          <h1 className="text-2xl font-serif font-extrabold text-dusk-plum tracking-tight">Emergency Contacts</h1>
          <p className="text-xs text-slate-500 font-medium">
            Responders who will be notified during simulated SOS broadcasts.
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-5 py-2.5 text-xs font-bold shadow-md shadow-brand-500/10 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4 text-sunset-coral" />
          <span>Add Contact</span>
        </button>
      </div>

      {/* Contacts List Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {emergencyContacts.length > 0 ? (
          emergencyContacts.map((contact) => (
            <div 
              key={contact.id}
              className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-warm-card flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-dusk-plum border border-violet-50/50">
                    <User className="h-4.5 w-4.5" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                    {contact.relation}
                  </span>
                </div>

                <h4 className="font-extrabold text-slate-855 text-xs tracking-tight uppercase">{contact.name}</h4>
                <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-2 font-bold font-mono">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {contact.phone}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-50 pt-3">
                <button
                  onClick={() => handleOpenEdit(contact)}
                  className="rounded-lg p-1.5 hover:bg-slate-50 text-slate-400 hover:text-dusk-plum transition-colors cursor-pointer"
                  title="Edit contact"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteContact(contact.id)}
                  className="rounded-lg p-1.5 hover:bg-slate-50 text-slate-400 hover:text-ember-red transition-colors cursor-pointer"
                  title="Delete contact"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="sm:col-span-2 lg:col-span-3 flex flex-col items-center justify-center rounded-[24px] border border-violet-100 bg-white p-12 text-center shadow-warm-card">
            <UserPlus className="h-10 w-10 text-slate-350 mb-2 animate-bounce" />
            <h4 className="font-bold text-slate-750 text-sm">No Emergency Responders</h4>
            <p className="text-xs text-slate-400 max-w-sm mt-1 font-semibold leading-relaxed mb-4">
              Add trusted friends, family, or safety coordinators to receive emergency broadcast simulations.
            </p>
            {/* Encouraging prefill action */}
            <button
              onClick={handlePreFillContacts}
              className="rounded-full bg-dusk-plum/10 text-dusk-plum px-5 py-2.5 text-xs font-bold hover:bg-dusk-plum/15 transition-all flex items-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5 text-sunset-coral" />
              <span>Pre-fill Demo Contacts</span>
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Modal Form */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title={editingContact ? "Edit Contact" : "Add Emergency Contact"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          
          <div>
            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
              Full Name
            </label>
            <input
              type="text"
              placeholder="e.g. Mom, Sister, Coordinator"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-blush-linen/30 px-4 py-2.5 text-xs font-semibold text-slate-700 placeholder-slate-400 focus:border-dusk-plum focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                Relation / Tag
              </label>
              <select
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-blush-linen/30 px-4 py-2.5 text-xs font-semibold text-slate-750 focus:border-dusk-plum focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Sister">Sister</option>
                <option value="Brother">Brother</option>
                <option value="Friend">Friend</option>
                <option value="Spouse">Spouse</option>
                <option value="Coordinator">Coordinator</option>
              </select>
            </div>

            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                placeholder="+91 XXXXX XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-blush-linen/30 px-4 py-2.5 text-xs font-semibold text-slate-700 placeholder-slate-400 focus:border-dusk-plum focus:bg-white focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-3">
            <button
              type="submit"
              className="flex-1 rounded-full bg-dusk-plum hover:bg-brand-600 text-white py-2.5 text-xs font-bold shadow-md transition-colors"
            >
              {editingContact ? "Save Changes" : "Create Contact"}
            </button>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-4 py-2.5 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
          </div>

        </form>
      </Modal>

    </div>
  );
}
