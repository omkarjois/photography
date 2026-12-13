import React, { useEffect, useState } from 'react';
import { listMembers, updateMember } from '../services/crmService';
import { formatDate } from '@shared/firebase';

export default function MembersPage() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listMembers()
      .then(setMembers)
      .finally(() => setLoading(false));
  }, []);

  const toggleRole = async (m) => {
    const nextRole = m.role === 'admin' ? 'member' : 'admin';
    if (
      !window.confirm(
        `Change ${m.email || m.displayName}'s role to "${nextRole}"?`
      )
    ) {
      return;
    }
    await updateMember(m.id, { role: nextRole });
    setMembers((prev) =>
      prev.map((item) => (item.id === m.id ? { ...item, role: nextRole } : item))
    );
  };

  const toggleStatus = async (m) => {
    const nextStatus = m.status === 'suspended' ? 'active' : 'suspended';
    await updateMember(m.id, { status: nextStatus });
    setMembers((prev) =>
      prev.map((item) =>
        item.id === m.id ? { ...item, status: nextStatus } : item
      )
    );
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-white">Members</h1>
      <p className="mt-1 text-sm text-neutral-400">
        Manage viewer access and admin roles for Watch and CRM.
      </p>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-800 bg-neutral-900/40">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-800 text-xs text-neutral-400">
            <tr>
              <th className="px-4 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/70">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                  Loading members...
                </td>
              </tr>
            ) : members.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-neutral-500">
                  No members registered yet.
                </td>
              </tr>
            ) : (
              members.map((m) => (
                <tr key={m.id} className="hover:bg-neutral-900/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-neutral-100">
                      {m.displayName || 'Unnamed Member'}
                    </p>
                    <p className="text-xs text-neutral-500">{m.email || m.id}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        m.role === 'admin'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/20'
                          : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {m.role || 'member'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        m.status === 'suspended'
                          ? 'bg-red-500/15 text-red-300 border border-red-500/20'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                      }`}
                    >
                      {m.status || 'active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-400">
                    {formatDate(m.createdAt) || '—'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => toggleRole(m)}
                      className="rounded-lg border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-800"
                    >
                      Make {m.role === 'admin' ? 'Member' : 'Admin'}
                    </button>
                    <button
                      onClick={() => toggleStatus(m)}
                      className="rounded-lg border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-800"
                    >
                      {m.status === 'suspended' ? 'Restore' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
