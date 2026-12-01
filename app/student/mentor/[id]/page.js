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
  const [period, setPeriod] = useState('1');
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
    setPeriod(String(mentor?.period || 1));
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
    const parsedPeriod = parseInt(period, 10);

    await supabase.from('profiles').update({
      period: parsedPeriod,
    }).eq('id', viewer.id);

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
            style={{ background: 'transparent', border: '1px solid #fff' }}
            onClick={() => router.back()}
          >
            Back
          </button>

          <button className="btn" style={{ background: 'transparent', border: '1px solid #fff' }} onClick={logout}>Log out</button>
        </div>
      </div>

      {/* Main Profile View */}
      <div className="container" style={{ marginTop: 24 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h2>{mentor.name}</h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {viewer && viewer.id === mentor.id && (
                <button
                  className="btn"
                  style={{ background: 'var(--gold)', border: 'none', color: '#fff', fontWeight: 600 }}
                  onClick={openEditModal}
                >
                  Edit Profile
                </button>
              )}
              <span className="pill" style={{ background: 'var(--gold)', color: '#fff' }}>Period {mentor.period}</span>
            </div>
          </div>

          <p style={{ marginTop: 12 }}>{mp.bio || 'No bio provided yet.'}</p>

          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 6, fontWeight: 700 }}>Subjects</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(mp.subjects || []).map(s => (
                <span key={s} className="pill" style={{ background: 'var(--chalk)', color: '#fff' }}>{s}</span>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 6, fontWeight: 700 }}>Available Days</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(mp.days || []).map(d => (
                <span key={d} className="pill" style={{ background: 'var(--kraft-dark)', color: 'var(--ink-soft)' }}>{d}</span>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 6, fontWeight: 700 }}>Accolades</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(mp.accolades || []).map((a, i) => (
                <span key={i} className="pill" style={{ background: 'var(--gold)', color: '#fff' }}>{a}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Certified Hours & Reviews Section */}
        <div className="card" style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 4 }}>Certified Hours: {totalHours} hrs</h3>
        </div>

        <h3 style={{ marginTop: 24, marginBottom: 12 }}>Student Reviews & Sessions</h3>
        {certifiedSessions.length === 0 && (
          <div style={{ color: 'var(--ink-soft)', marginBottom: 24 }}>No certified sessions yet.</div>
        )}

        {certifiedSessions.map(s => (
          <div className="card" key={s.id} style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, marginBottom
