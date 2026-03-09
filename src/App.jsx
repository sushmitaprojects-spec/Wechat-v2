import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Send,
  Image as ImageIcon,
  Video,
  Mic,
  Search,
  MoreVertical,
  Menu,
  User,
  Check,
  CheckCheck,
  Paperclip,
  FileText,
  Calendar,
  Smile,
  LogOut,
  Languages,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import EmojiPicker from 'emoji-picker-react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Auth from './Auth';
import { supabase } from './supabase';
import './i18n';

const App = () => {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('wechat_current_user');
    return saved ? JSON.parse(saved) : null;
  });
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [recentChats, setRecentChats] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChat, setActiveChat] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [chatSearchFilter, setChatSearchFilter] = useState('text');
  const [showChatSearch, setShowChatSearch] = useState(false);
  const chatSearchContainerRef = useRef(null);
  const [inputText, setInputText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('none');
  const [isTranslating, setIsTranslating] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPickerRef = useRef(null);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifSearchQuery, setGifSearchQuery] = useState('');
  const [gifs, setGifs] = useState([]);
  const gifPickerRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const messagesEndRef = useRef(null);
  const dropdownRef = useRef(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const docInputRef = useRef(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowAttachments(false);
      }
      if (chatSearchContainerRef.current && !chatSearchContainerRef.current.contains(event.target)) {
        if (!chatSearchQuery) {
          setShowChatSearch(false);
        }
      }
      if (gifPickerRef.current && !gifPickerRef.current.contains(event.target)) {
        setShowGifPicker(false);
      }
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [chatSearchQuery]);

  // Giphy fetch logic
  useEffect(() => {
    if (!showGifPicker) return;

    const fetchGifs = async () => {
      const apiKey = import.meta.env.VITE_GIPHY_API_KEY;
      if (!apiKey) return;

      const endpoint = gifSearchQuery.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${encodeURIComponent(gifSearchQuery)}&limit=16`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${apiKey}&limit=16`;

      try {
        const response = await fetch(endpoint);
        const data = await response.json();
        if (data.meta && data.meta.status === 401) {
          console.error("Giphy API Error: Unauthorized - Invalid API Key");
          setGifs([]);
        } else {
          setGifs(data.data || []);
        }
      } catch (error) {
        console.error("Error fetching GIFs:", error);
        setGifs([]);
      }
    };

    const timeoutId = setTimeout(() => {
      fetchGifs();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [gifSearchQuery, showGifPicker]);

  const renderMessageWithLargerEmojis = (text) => {
    if (!text) return null;
    const emojiRegex = /([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g;
    const parts = text.split(emojiRegex);
    return parts.map((part, index) => {
      if (part && part.match(emojiRegex)) {
        return <span key={index} style={{ fontSize: '130%' }}>{part}</span>;
      }
      return <React.Fragment key={index}>{part}</React.Fragment>;
    });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!currentUser || !import.meta.env.VITE_SUPABASE_URL) return;

    const fetchMessages = async () => {
      const { data } = await supabase.from('messages').select('*').order('created_at', { ascending: true });
      if (data) setMessages(data);
    };

    const fetchUsers = async () => {
      const { data } = await supabase.from('chat_users').select('*').neq('username', currentUser.username);
      if (data) {
        setRecentChats(data.map(user => ({
          id: user.id,
          name: user.username,
          time: 'New',
          date: '',
          preview: 'Available to chat'
        })));
      }
    };

    fetchMessages();
    fetchUsers();

    const subs = supabase.channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setMessages(prev => [...prev, payload.new]);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subs);
    };
  }, [currentUser]);

  const handleSend = async () => {
    if (inputText.trim()) {
      let finalContent = inputText;

      if (targetLanguage !== 'none') {
        setIsTranslating(true);
        try {
          const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY;
          if (!geminiApiKey || !geminiApiKey.startsWith('AIza')) {
            alert("Error: Your Gemini API Key in .env appears to be invalid or missing. It should start with 'AIza'.");
          } else {
            const genAI = new GoogleGenerativeAI(geminiApiKey);
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

            const langMap = { hi: 'Hindi', bn: 'Bengali', kn: 'Kannada' };
            const langName = langMap[targetLanguage] || 'English';

            const prompt = `Translate the following text into ${langName}. Return ONLY the direct translation, with absolutely no prefix, suffix, quotes or conversational text: ${inputText}`;
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            if (text) {
              finalContent = text.trim();
            }
          }
        } catch (e) {
          console.error("Gemini Translation API error:", e);
          alert("Translation failed! Error: " + e.message + " (Check your Gemini API Key)");
        }
        setIsTranslating(false);
      }

      const newMessage = {
        type: 'text',
        content: finalContent,
        sender: currentUser.username,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      };

      setInputText('');

      if (import.meta.env.VITE_SUPABASE_URL) {
        await supabase.from('messages').insert([newMessage]);
      } else {
        setMessages(prev => [...prev, { ...newMessage, id: Date.now() }]);
      }
    }
  };

  const handleFileUpload = async (e, type) => {
    const file = e.target.files[0];
    if (file) {
      setShowAttachments(false);

      let finalUrl = URL.createObjectURL(file);

      if (import.meta.env.VITE_SUPABASE_URL) {
        const fileName = `${Date.now()}_${file.name}`;
        const { error } = await supabase.storage.from('chat_files').upload(fileName, file);
        if (!error) {
          const { data: publicData } = supabase.storage.from('chat_files').getPublicUrl(fileName);
          finalUrl = publicData.publicUrl;
        }
      }

      const newMessage = {
        type: type,
        content: finalUrl,
        file_name: file.name,
        file_size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
        sender: currentUser.username,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      };

      if (import.meta.env.VITE_SUPABASE_URL) {
        await supabase.from('messages').insert([newMessage]);
      } else {
        setMessages(prev => [...prev, { ...newMessage, id: Date.now() }]);
      }
      e.target.value = '';
    }
  };

  const handleSendGif = async (gifUrl) => {
    const newMessage = {
      type: 'image',
      content: gifUrl,
      sender: currentUser.username,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };

    setShowGifPicker(false);
    setGifSearchQuery('');

    if (import.meta.env.VITE_SUPABASE_URL) {
      await supabase.from('messages').insert([newMessage]);
    } else {
      setMessages(prev => [...prev, { ...newMessage, id: Date.now() }]);
    }
  };

  // Removed translation functions

  const filteredChats = recentChats.filter(chat => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return chat.name.toLowerCase().includes(query) ||
      chat.preview.toLowerCase().includes(query) ||
      chat.time.toLowerCase().includes(query) ||
      chat.date.toLowerCase().includes(query);
  });

  const filteredMessages = messages.filter(msg => {
    if (!chatSearchQuery) return true;
    const query = chatSearchQuery.toLowerCase();
    if (chatSearchFilter === 'text') {
      const contentMatch = msg.type === 'text' && msg.content.toLowerCase().includes(query);
      const fileMatch = msg.fileName && msg.fileName.toLowerCase().includes(query);
      return contentMatch || fileMatch;
    } else {
      const timeMatch = msg.time.toLowerCase().includes(query);
      const dateMatch = msg.date && msg.date.toLowerCase().includes(query);
      return timeMatch || dateMatch;
    }
  });

  const handleLogin = (user) => {
    localStorage.setItem('wechat_current_user', JSON.stringify(user));
    setCurrentUser(user);
  };

  const handleLogout = () => {
    localStorage.removeItem('wechat_current_user');
    setCurrentUser(null);
  };

  if (!currentUser) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <motion.div
        className="sidebar"
        initial={false}
        animate={{ width: isSidebarOpen ? 350 : 80 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}
      >
        <div className="header" style={{ padding: isSidebarOpen ? '0 16px' : '0', justifyContent: isSidebarOpen ? 'space-between' : 'center' }}>
          {isSidebarOpen && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="glass-panel" style={{ width: 38, height: 38, borderRadius: '8px', overflow: 'hidden', boxShadow: 'none', border: 'none' }}>
                <img src="/logo.png" alt="WeChat" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary-color)', letterSpacing: '-0.5px' }}>{t('app_name')}</h2>
            </div>
          )}
          <div style={{ position: 'relative', display: 'flex', gap: '8px' }}>
            {isSidebarOpen && (
              <button
                onClick={handleLogout}
                className="glass-panel"
                title="Logout"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px',
                  color: 'var(--text-secondary)',
                  background: 'white',
                  border: '1px solid var(--glass-border)',
                  cursor: 'pointer',
                  borderRadius: '8px'
                }}
              >
                <LogOut size={20} />
              </button>
            )}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="glass-panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px',
                color: 'var(--text-secondary)',
                background: 'white',
                border: '1px solid var(--glass-border)',
                cursor: 'pointer',
                borderRadius: '8px'
              }}
            >
              <Menu size={20} />
            </button>
          </div>
        </div>

        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div style={{ padding: '16px' }}>
              <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', padding: '10px 16px', gap: '10px', background: 'rgba(255,255,255,0.8)', position: 'relative' }}>
                <Search size={18} color="var(--text-secondary)" />
                <input
                  type="text"
                  placeholder={t('search_placeholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', outline: 'none', width: '100%' }}
                />
              </div>
            </div>
          </motion.div>
        )}

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {filteredChats.map((chat) => (
            <div
              key={chat.id}
              onClick={() => setActiveChat(chat.name)}
              className="chat-item"
              style={{
                padding: isSidebarOpen ? '16px' : '16px 0',
                display: 'flex',
                gap: '12px',
                cursor: 'pointer',
                borderBottom: '1px solid var(--glass-border)',
                justifyContent: isSidebarOpen ? 'flex-start' : 'center',
                background: activeChat === chat.name ? 'rgba(0,0,0,0.05)' : 'transparent'
              }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <User size={24} color="var(--primary-color)" />
              </div>
              {isSidebarOpen && (
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{chat.name}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{chat.time}</span>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {chat.preview}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Main Chat Area */}
      <div className="chat-main">
        <div className="header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={20} color="var(--primary-color)" />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>{activeChat || "Select a chat"}</h3>
              {activeChat && <span style={{ fontSize: '0.75rem', color: '#10b981' }}>● {t('online')}</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '20px', color: 'var(--text-secondary)', alignItems: 'center' }}>
            {showChatSearch ? (
              <div ref={chatSearchContainerRef} style={{ position: 'relative', display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.8)', border: '1px solid var(--glass-border)', padding: '6px 12px', borderRadius: '12px', width: '250px' }}>
                <Search size={16} color="var(--text-secondary)" />
                <input
                  type="text"
                  autoFocus
                  placeholder={chatSearchFilter === 'text' ? 'Search messages...' : 'Search Date / Time...'}
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', outline: 'none', width: '100%', marginLeft: '8px', fontSize: '0.9rem' }}
                />
                <button
                  onClick={() => setChatSearchFilter(prev => prev === 'text' ? 'date' : 'text')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0, marginLeft: '4px' }}
                  title="Toggle Date Search"
                >
                  <Calendar size={16} color={chatSearchFilter === 'date' ? 'var(--primary-color)' : 'var(--text-secondary)'} />
                </button>
              </div>
            ) : (
              <Search size={20} style={{ cursor: 'pointer' }} onClick={() => { setChatSearchFilter('text'); setShowChatSearch(true); setChatSearchQuery(''); }} />
            )}
            <MoreVertical size={20} style={{ cursor: 'pointer' }} />
          </div>
        </div>

        <div className="messages-area">
          <AnimatePresence>
            {filteredMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`message ${msg.sender === currentUser.username ? 'sent' : 'received'} msg-${msg.type}`}
              >
                <div style={{ paddingRight: '20px' }}>
                  {msg.type === 'text' && <div>{renderMessageWithLargerEmojis(msg.content)}</div>}
                </div>

                {msg.type === 'image' && (
                  <div className="media-content">
                    <img src={msg.content} alt="" style={{ borderRadius: '10px', maxWidth: '100%', objectFit: 'cover' }} />
                  </div>
                )}

                {msg.type === 'video' && (
                  <div className="media-content">
                    <video controls style={{ borderRadius: '10px', maxWidth: '100%' }}>
                      <source src={msg.content} />
                    </video>
                  </div>
                )}

                {msg.type === 'audio' && (
                  <div className="media-content" style={{ minWidth: '280px', padding: '10px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', padding: '0 8px' }}>
                      <div style={{ background: 'var(--accent-soft)', padding: '6px', borderRadius: '50%' }}>
                        <Mic size={14} style={{ color: 'var(--primary-color)' }} />
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>Audio Message</span>
                    </div>
                    <audio controls className="audio-player" style={{ width: '100%', height: '40px', outline: 'none' }}>
                      <source src={msg.content} />
                    </audio>
                  </div>
                )}

                {msg.type === 'document' && (
                  <div className="media-content" style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--panel-bg)', padding: '12px', borderRadius: '12px', minWidth: '220px', border: '1px solid var(--glass-border)' }}>
                    <div style={{ background: 'var(--accent-soft)', color: 'var(--primary-color)', padding: '12px', borderRadius: '10px', display: 'flex' }}>
                      <FileText size={20} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
                      <span style={{ fontWeight: '600', fontSize: '0.9rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', color: 'var(--text-primary)' }}>{msg.fileName || 'Document'}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{msg.fileSize || 'FILE'}</span>
                    </div>
                  </div>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '4px',
                  marginTop: '4px',
                  fontSize: '0.7rem',
                  opacity: 0.8,
                  position: (msg.type === 'image' || msg.type === 'video') ? 'absolute' : 'static',
                  bottom: (msg.type === 'image' || msg.type === 'video') ? '12px' : 'auto',
                  right: (msg.type === 'image' || msg.type === 'video') ? '12px' : 'auto',
                  background: (msg.type === 'image' || msg.type === 'video') ? 'rgba(0,0,0,0.5)' : 'transparent',
                  color: (msg.type === 'image' || msg.type === 'video') ? 'white' : 'var(--text-secondary)',
                  padding: (msg.type === 'image' || msg.type === 'video') ? '3px 8px' : '0',
                  borderRadius: (msg.type === 'image' || msg.type === 'video') ? '10px' : '0',
                  zIndex: 2
                }}>
                  {msg.time}
                  {msg.sender === currentUser.username && <CheckCheck size={12} style={{ color: (msg.type === 'image' || msg.type === 'video') ? '#10b981' : 'var(--primary-color)' }} />}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        <div className="input-area">
          <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', padding: '8px 16px', gap: '12px', background: 'white', position: 'relative' }}>
            <div style={{ position: 'relative' }} ref={dropdownRef}>
              <button
                onClick={() => setShowAttachments(!showAttachments)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                <Paperclip size={20} />
              </button>

              <AnimatePresence>
                {showAttachments && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: -10, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: 0,
                      background: 'white',
                      borderRadius: '12px',
                      boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                      border: '1px solid var(--glass-border)',
                      padding: '8px',
                      zIndex: 100,
                      minWidth: '140px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <input type="file" accept="image/*" ref={imageInputRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'image')} />
                    <input type="file" accept="video/*" ref={videoInputRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'video')} />
                    <input type="file" accept="audio/*" ref={audioInputRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'audio')} />
                    <input type="file" accept=".pdf,.doc,.docx,.txt,.xls,.xlsx,.csv" ref={docInputRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'document')} />

                    <button className="dropdown-item" onClick={() => imageInputRef.current?.click()}>
                      <ImageIcon size={18} /> {t('image')}
                    </button>
                    <button className="dropdown-item" onClick={() => videoInputRef.current?.click()}>
                      <Video size={18} /> {t('video')}
                    </button>
                    <button className="dropdown-item" onClick={() => audioInputRef.current?.click()}>
                      <Mic size={18} /> {t('audio')}
                    </button>
                    <button className="dropdown-item" onClick={() => docInputRef.current?.click()}>
                      <FileText size={18} /> Document
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Emoji Picker */}
            <div style={{ position: 'relative' }} ref={emojiPickerRef}>
              <button
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                style={{ background: 'none', border: 'none', color: showEmojiPicker ? 'var(--primary-color)' : 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                title="Emoji"
              >
                <Smile size={20} />
              </button>

              <AnimatePresence>
                {showEmojiPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: 0,
                      marginBottom: '16px',
                      zIndex: 100,
                      boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
                      borderRadius: '8px',
                      overflow: 'hidden'
                    }}
                  >
                    <EmojiPicker
                      onEmojiClick={(emojiObject) => {
                        setInputText(prev => prev + emojiObject.emoji);
                      }}
                      width={320}
                      height={400}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div style={{ position: 'relative' }} ref={gifPickerRef}>
              <button
                onClick={() => setShowGifPicker(!showGifPicker)}
                style={{ background: 'none', border: 'none', color: showGifPicker ? 'var(--primary-color)' : 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                title="Send a GIF"
              >
                <div style={{ fontWeight: 800, fontSize: '0.65rem', padding: '2px 4px', border: `2px solid currentColor`, borderRadius: '6px', lineHeight: 1 }}>GIF</div>
              </button>

              <AnimatePresence>
                {showGifPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: '-20px',
                      marginBottom: '16px',
                      background: 'white',
                      borderRadius: '16px',
                      boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
                      border: '1px solid var(--glass-border)',
                      padding: '16px',
                      zIndex: 100,
                      width: '320px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Search GIPHY..."
                      value={gifSearchQuery}
                      onChange={(e) => setGifSearchQuery(e.target.value)}
                      autoFocus
                      style={{
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1px solid var(--glass-border)',
                        outline: 'none',
                        background: '#f8fafc',
                        fontSize: '0.9rem',
                        width: '100%'
                      }}
                    />
                    <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', paddingRight: '4px', maxHeight: '300px' }}>
                      {gifs.map(gif => (
                        <img
                          key={gif.id}
                          src={gif.images.fixed_height_small.url}
                          alt={gif.title}
                          onClick={() => handleSendGif(gif.images.fixed_height.url)}
                          style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: '1px solid var(--glass-border)' }}
                        />
                      ))}
                      {gifs.length === 0 && <div style={{ gridColumn: 'span 2', textAlign: 'center', padding: '30px 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No GIFs found (or Invalid API Key)</div>}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', padding: '4px 8px', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
              <Languages size={18} color="var(--primary-color)" />
              <select
                value={targetLanguage}
                onChange={(e) => {
                  const val = e.target.value;
                  setTargetLanguage(val);
                  if (val === 'none') i18n.changeLanguage('en');
                  else if (val === 'hi') i18n.changeLanguage('hi');
                  else if (val === 'bn' || val === 'kn') i18n.changeLanguage('en'); // We don't have static UI translations for bn and kn yet, but targetLanguage handles chat translation.
                }}
                style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '0.85rem', cursor: 'pointer', appearance: 'none', paddingLeft: '6px', fontWeight: 600 }}
              >
                <option value="none">EN</option>
                <option value="hi">HI</option>
                <option value="bn">BN</option>
                <option value="kn">KN</option>
              </select>
            </div>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !isTranslating && handleSend()}
              placeholder={t('type_message')}
              style={{
                flex: 1,
                background: '#f1f5f9',
                border: 'none',
                color: 'var(--text-primary)',
                outline: 'none',
                padding: '10px 16px',
                borderRadius: '12px'
              }}
            />
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSend}
              disabled={isTranslating}
              style={{
                background: isTranslating ? 'var(--text-secondary)' : 'var(--primary-color)',
                border: 'none',
                color: 'white',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isTranslating ? 'not-allowed' : 'pointer',
                boxShadow: isTranslating ? 'none' : '0 4px 12px rgba(79, 70, 229, 0.3)'
              }}
            >
              {isTranslating ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
