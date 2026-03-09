import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Lock, Mail, ArrowRight, UserPlus, LogIn, Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from './supabase';

export default function Auth({ onLogin }) {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({ username: '', password: '', email: '', confirmPassword: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleAuth = async (e) => {
        e.preventDefault();
        if (!supabase) {
            setError('Supabase client not initialized. Add environment variables.');
            return;
        }

        if (!formData.username || !formData.password || (!isLogin && (!formData.email || !formData.confirmPassword))) {
            setError('Please fill all fields');
            return;
        }

        if (!isLogin && formData.password !== formData.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        setLoading(true);
        setError('');

        try {
            if (isLogin) {
                const { data, error } = await supabase
                    .from('chat_users')
                    .select('*')
                    .eq('username', formData.username)
                    .single();

                if (error || !data) {
                    setError('Invalid username or password');
                } else if (data.password !== formData.password) {
                    setError('Invalid username or password');
                } else {
                    onLogin(data);
                }
            } else {
                // Sign Up
                const { data: existingUser } = await supabase
                    .from('chat_users')
                    .select('id')
                    .eq('username', formData.username)
                    .single();

                if (existingUser) {
                    setError('Username already taken');
                } else {
                    const newUser = {
                        username: formData.username,
                        email: formData.email,
                        password: formData.password
                    };

                    const { data: insertedData, error: insertError } = await supabase
                        .from('chat_users')
                        .insert([newUser])
                        .select()
                        .single();

                    if (insertError) {
                        setError(insertError.message || 'Error creating account');
                    } else {
                        onLogin(insertedData);
                    }
                }
            }
        } catch (err) {
            setError('Connection failed. Please check your Supabase credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={containerStyles}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                style={boxStyles}
            >
                <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                    <div style={iconStyles}>
                        <img src="/logo.png" alt="WeChat" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary-color)' }}>
                        WeChat
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
                        {isLogin ? 'Welcome back to the chat!' : 'Create a new account'}
                    </p>
                </div>

                {error && (
                    <div style={errorStyles}>{error}</div>
                )}

                <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {!isLogin && (
                        <div style={inputContainerStyles}>
                            <Mail size={18} color="var(--text-secondary)" />
                            <input
                                type="email"
                                placeholder="Email Address"
                                value={formData.email}
                                onChange={e => { setFormData({ ...formData, email: e.target.value }); setError(''); }}
                                style={inputStyles}
                            />
                        </div>
                    )}

                    <div style={inputContainerStyles}>
                        <User size={18} color="var(--text-secondary)" />
                        <input
                            type="text"
                            placeholder="Username"
                            value={formData.username}
                            onChange={e => { setFormData({ ...formData, username: e.target.value }); setError(''); }}
                            style={inputStyles}
                        />
                    </div>

                    <div style={inputContainerStyles}>
                        <Lock size={18} color="var(--text-secondary)" />
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Password"
                            value={formData.password}
                            onChange={e => { setFormData({ ...formData, password: e.target.value }); setError(''); }}
                            style={inputStyles}
                        />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeButtonStyles}>
                            {showPassword ? <Eye size={18} color="var(--text-secondary)" /> : <EyeOff size={18} color="var(--text-secondary)" />}
                        </button>
                    </div>

                    {!isLogin && (
                        <div style={inputContainerStyles}>
                            <Lock size={18} color="var(--text-secondary)" />
                            <input
                                type={showConfirmPassword ? "text" : "password"}
                                placeholder="Confirm Password"
                                value={formData.confirmPassword}
                                onChange={e => { setFormData({ ...formData, confirmPassword: e.target.value }); setError(''); }}
                                style={inputStyles}
                            />
                            <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={eyeButtonStyles}>
                                {showConfirmPassword ? <Eye size={18} color="var(--text-secondary)" /> : <EyeOff size={18} color="var(--text-secondary)" />}
                            </button>
                        </div>
                    )}

                    <button type="submit" style={btnStyles} disabled={loading}>
                        {loading ? <Loader2 size={18} className="spin" /> : (isLogin ? <><LogIn size={18} /> Login</> : <><UserPlus size={18} /> Sign Up</>)}
                    </button>
                </form>

                <div style={{ textAlign: 'center', marginTop: '24px' }}>
                    <button
                        onClick={() => { setIsLogin(!isLogin); setError(''); setFormData({ username: '', password: '', email: '', confirmPassword: '' }); setShowPassword(false); setShowConfirmPassword(false); }}
                        style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}
                    >
                        {isLogin ? "Don't have an account? Sign up" : "Already have an account? Login"}
                        <ArrowRight size={14} style={{ marginLeft: '4px', verticalAlign: 'middle' }} />
                    </button>
                </div>
            </motion.div>
        </div>
    );
}

const containerStyles = {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    backgroundImage: 'radial-gradient(circle at 50% 50%, #e2e8f0 0%, #f1f5f9 100%)'
};

const boxStyles = {
    background: 'rgba(255, 255, 255, 0.9)',
    backdropFilter: 'blur(20px)',
    padding: '40px',
    borderRadius: '24px',
    boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
    border: '1px solid var(--glass-border)',
    width: '100%',
    maxWidth: '400px'
};

const iconStyles = {
    width: '64px',
    height: '64px',
    margin: '0 auto 16px auto',
    borderRadius: '16px',
    overflow: 'hidden',
    boxShadow: '0 8px 16px rgba(0,0,0,0.1)'
};

const inputContainerStyles = {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 16px',
    background: '#f8fafc',
    border: '1px solid var(--glass-border)',
    borderRadius: '12px',
    gap: '12px'
};

const inputStyles = {
    background: 'none',
    border: 'none',
    outline: 'none',
    width: '100%',
    fontSize: '1rem',
    color: 'var(--text-primary)'
};

const btnStyles = {
    background: 'var(--primary-color)',
    color: 'white',
    border: 'none',
    padding: '14px',
    borderRadius: '12px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'transform 0.1s',
    marginTop: '8px'
};

const errorStyles = {
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    padding: '10px',
    borderRadius: '8px',
    marginBottom: '16px',
    fontSize: '0.85rem',
    textAlign: 'center',
    border: '1px solid #fecaca'
};

const eyeButtonStyles = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0'
};
