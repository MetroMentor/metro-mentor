'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '../../../../lib/supabaseClient';

export default function PublicMentorProfile() {
  const router = useRouter();
  const params = useParams();

  const [mentor, setMentor] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [allSubjects, setAllSubjects] = useState([]);
  const [certifiedSessions, setCertifiedSessions] = useState([]);
  const [totalHours, setTotalHours] = useState(0);

  // Edit Profile modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [mySubjects, setMySubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [myDays, setMyDays] = useState([]);
  const [bio, setBio] = useState('');
  const [accoladeInput, setAccoladeInput] = useState('');
  const [accolades, setAccolades] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    load();
  }, [params.id]);

  async function load() {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (authUser) {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
      setViewer(profile);
    }

    const { data: subjectRows } = await supabase.from('subjects').select('name').order('name', { ascending: true });
    setAllSubjects((subjectRows || []).map(s => s.name));

    const nameFromUrl = decodeURIComponent(params.id).replace(/-/g, ' ');

    const { data: mentorRow, error } = await supabase
      .from('profiles')
      .select('id, name, grade, period, mentor_profiles(subjects, days, hours_certified, accolades, bio)')
      .ilike('name', nameFromUrl)
      .eq('role', 'mentor')
      .limit(1)
      .single();

    if (error || !mentorRow) {
      setMentor('NOT_FOUND');
    } else {
      setMentor(mentorRow);

      // Fetch certified sessions and reviews for this mentor
      const { data: sessionRows } = await supabase
        .from('sessions')
        .select('id, subject, hours, rating, feedback, student_name, student:student_id(name)')
        .eq('mentor_id', mentorRow.id)
        .eq('status', 'certified');

      setCertifiedSessions(sessionRows || []);
      const sum = (sessionRows || []).reduce((acc, s) => acc + (s.hours || 0), 0);
      setTotalHours(sum);
    }
  }

  function openEditModal() {
    const mp = mentor?.mentor_profiles || {};
    setMySubjects(mp.subjects || []);
    setSelectedSubject('');
    setMyDays(mp.days || []);
    setBio(mp.bio || '');
    setAccolades(mp.accolades || []);
    setIsEditOpen(true);
  }

  function addSubject(subjectToAdd) {
    const sub = subjectToAdd || selectedSubject;
    if (!sub || mySubjects.includes(sub)) return;
    setMySubjects(prev => [...prev, sub]);
    setSelectedSubject('');
  }

  function removeSubject(s) {
    setMySubjects(prev => prev.filter(x => x !== s));
  }

  function toggleDay(d) {
    setMyDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  }

  function addAccolade() {
    if (!accoladeInput.trim()) return;
    setAccolades(prev => [...prev, accoladeInput.trim()]);
    setAccoladeInput('');
  }

  function removeAccolade(i) {
    setAccolades(prev => prev.filter((_, idx) => idx !== i));
  }

  async function saveProfile() {
    setSavingProfile(true);
    await supabase.from('mentor_profiles').update({
      subjects: mySubjects,
      days: myDays,
      bio,
      accolades,
    }).eq('id', viewer.id);
    
    setSavingProfile(false);
    setIsEditOpen(false);
    load();
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push('/');
  }

  if (mentor === 'NOT_FOUND') return <div className="container" style={{ marginTop: '2rem' }}>Mentor not found.</div>;
  if (!mentor) return <div className="container">Loading…</div>;

  const mp = mentor.mentor_profiles || {};
  const availableSubjects = allSubjects.filter(s => !mySubjects.includes(s));

  return (
    <div>
      {/* Topbar */}
      <div className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 800 }}>METRO MENTOR</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {viewer && (
            <div>
              {viewer.name} <span className="pill" style={{ background: 'var(--gold)', color: '#fff', marginLeft: 8 }}>{viewer.role === 'mentor' ? `Mentor · P${viewer.period}` : `Student · P${viewer.period}`}</span>
            </div>
          )}

          <button 
            className="btn" 
            style={{ background:
