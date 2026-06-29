import React, { useState, useRef, useEffect } from 'react';
import { IoAttachOutline, IoSend } from "react-icons/io5";
import { BiMicrophone, BiSearch, BiChat, BiCamera, BiPlus } from "react-icons/bi";
import { IoIosArrowDown } from "react-icons/io";
import { RiVoiceprintLine } from "react-icons/ri";
import { GiHamburgerMenu } from "react-icons/gi";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const STORAGE_KEY = 'novaforge_chats';
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;

const LoadingDots = () => (
  <div className="flex justify-start">
    <div className="bg-zinc-900 px-6 py-4 rounded-3xl flex items-center gap-1.5">
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0.15s]" />
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0.3s]" />
    </div>
  </div>
);

const ChatMessage = ({ role, content }) => {
  const isUser = role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[75%] px-6 py-5 rounded-3xl text-[17px] leading-relaxed
        ${isUser ? 'bg-white text-black' : 'bg-zinc-900 text-gray-100'}`}>
        {isUser ? (
          <span className="whitespace-pre-wrap">{content}</span>
        ) : (
          <div className="prose prose-invert prose-zinc max-w-none prose-headings:mb-3 prose-p:mb-4">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ inline, className, children, ...props }) {
                  return !inline ? (
                    <div className="my-5 bg-black border border-zinc-700 rounded-2xl overflow-hidden">
                      <pre className="overflow-x-auto p-5 text-sm font-mono text-gray-200 leading-relaxed">
                        <code className={className} {...props}>{children}</code>
                      </pre>
                    </div>
                  ) : (
                    <code className="bg-zinc-800 text-white px-1.5 py-0.5 rounded font-mono text-sm" {...props}>
                      {children}
                    </code>
                  );
                },
                ul: ({ children }) => <ul className="list-disc pl-6 space-y-2 my-4">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-6 space-y-2 my-4">{children}</ol>,
                li: ({ children }) => <li className="leading-relaxed pl-2">{children}</li>,
                p: ({ children }) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
};

const MainPg = () => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatRef = useRef(null);

  // Load chats
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      setChats(parsed);
      setActiveChatId(parsed[0]?.id || null);
    } else {
      const initial = {
        id: Date.now(),
        title: "New Chat",
        messages: [{ role: 'assistant', content: "Hello! I'm **NovaForge AI** powered by Groq. How can I help you today?" }]
      };
      setChats([initial]);
      setActiveChatId(initial.id);
    }
  }, []);

  // Save chats
  useEffect(() => {
    if (chats.length > 0) localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  }, [chats]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [chats, isLoading]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userInput = input.trim();

    // Add user message
    setChats(prevChats => {
      const newChats = prevChats.map(chat => 
        chat.id === activeChatId 
          ? { ...chat, messages: [...chat.messages, { role: 'user', content: userInput }] }
          : chat
      );
      return newChats;
    });

    setInput('');
    setIsLoading(true);

    try {
      // Get latest chat data after update
      const currentChats = chats.find(c => c.id === activeChatId);
      if (!currentChats) return;

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: 'system',
              content: `You are NovaForge AI, a helpful, intelligent, and friendly assistant. Use markdown properly.`
            },
            ...currentChats.messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: userInput }
          ],
          temperature: 0.7,
          max_tokens: 2048,
        }),
      });

      const data = await response.json();
      const aiReply = data.choices[0]?.message?.content || "Sorry, I couldn't generate a response.";

      setChats(prev => prev.map(chat =>
        chat.id === activeChatId
          ? { ...chat, messages: [...chat.messages, { role: 'assistant', content: aiReply }] }
          : chat
      ));
    } catch (error) {
      console.error(error);
      setChats(prev => prev.map(chat =>
        chat.id === activeChatId
          ? { ...chat, messages: [...chat.messages, { role: 'assistant', content: "Sorry, there was an error connecting. Please try again." }] }
          : chat
      ));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const createNewChat = () => {
    const newChat = {
      id: Date.now(),
      title: "New Chat",
      messages: [{ role: 'assistant', content: "Hello! I'm **NovaForge AI** powered by Groq. How can I help you today?" }]
    };
    setChats(prev => [...prev, newChat]);
    setActiveChatId(newChat.id);
  };

  const currentChat = chats.find(c => c.id === activeChatId);

  return (
    <div className="h-screen w-full flex overflow-hidden bg-black text-white">
      {/* Sidebar */}
      <aside className={`${isExpanded ? 'w-80' : 'w-20'} border-r border-zinc-800 h-full flex flex-col transition-all duration-300 bg-black flex-shrink-0`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          {isExpanded && <img src="/NFLogo.png" alt="NovaForge" className="w-10 h-10" />}
          <button onClick={() => setIsExpanded(!isExpanded)} className="text-white text-xl p-2 hover:bg-zinc-900 rounded-lg transition cursor-pointer">
            <GiHamburgerMenu />
          </button>
        </div>

        <div className="px-3 mt-4 flex flex-col gap-1">
          {[
            { icon: BiSearch, label: 'Search' },
            { icon: BiChat, label: 'Chat' },
            { icon: RiVoiceprintLine, label: 'Voice' },
            { icon: BiCamera, label: 'Imagine' }
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-3 cursor-pointer hover:bg-zinc-900 p-3 rounded-xl transition">
              <Icon className="text-white text-xl flex-shrink-0" />
              {isExpanded && <span className="text-white font-medium">{label}</span>}
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-3 mt-6">
          {isExpanded && (
            <>
              <div className="text-white flex items-center gap-2 px-3 py-2">
                <span className="font-bold text-sm uppercase tracking-wider">Projects</span>
                <IoIosArrowDown className="text-xs" />
              </div>
              <div onClick={createNewChat} className="flex items-center gap-3 px-3 py-2 cursor-pointer text-gray-500 hover:text-white transition rounded-xl">
                <BiPlus className="text-xl" /><span>New Chat</span>
              </div>

              <div className="text-white flex items-center gap-2 px-3 py-2 mt-6">
                <span className="font-bold text-sm uppercase tracking-wider">History</span>
                <IoIosArrowDown className="text-xs" />
              </div>

              <div className="mt-2 space-y-1">
                {chats.map(chat => (
                  <div
                    key={chat.id}
                    onClick={() => setActiveChatId(chat.id)}
                    className={`px-4 py-2 rounded-xl cursor-pointer text-sm transition truncate
                      ${activeChatId === chat.id ? 'bg-zinc-800' : 'hover:bg-zinc-900'}`}
                  >
                    {chat.title}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {isLoggedIn && (
          <div className="flex-shrink-0 border-t border-zinc-800 p-4">
            <div className="flex items-center gap-3">
              <div className="bg-white text-black rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-semibold text-sm">A</div>
              {isExpanded && (
                <>
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="text-white truncate font-medium text-sm">ABDULHAMEED</span>
                    <span className="text-gray-500 text-xs">Free</span>
                  </div>
                  <button className="border border-zinc-700 hover:border-white transition rounded-full px-4 py-1 text-xs font-medium text-white">Upgrade</button>
                </>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-black">
        <div className="h-14 flex items-center justify-end px-6 flex-shrink-0 relative z-10 mt-2">
          {!isLoggedIn ? (
            <div className="flex items-center gap-3">
              <button className="px-5 py-2 text-sm font-medium hover:bg-zinc-900 rounded-xl transition">Log in</button>
              <button className="px-5 py-2 text-sm font-medium bg-white text-black rounded-xl hover:bg-gray-200 transition">Sign up</button>
            </div>
          ) : (
            <div className="text-sm text-gray-400">Welcome back</div>
          )}
        </div>

        {currentChat && currentChat.messages.length <= 1 ? (
          // Centered Layout (No Messages Yet)
          <div className="flex-1 flex flex-col items-center justify-center p-4">
            <div className="flex items-center justify-center mb-8 gap-4">
              <img src="/NFLogo.png" alt="NovaForge" className="w-16 h-16" />
              <h1 className="text-white text-4xl font-bold tracking-[4px]" style={{ fontFamily: 'Orbitron, sans-serif' }}>NovaForge</h1>
            </div>
            
            <div className="w-full max-w-[800px] relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                className="w-full h-16 text-white border border-zinc-700 rounded-full pl-14 pr-32 text-base bg-zinc-900/50 focus:outline-none focus:border-white focus:ring-1 focus:ring-white placeholder:text-gray-500 transition shadow-lg"
                placeholder="What do you want to know?"
              />
              <IoAttachOutline className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 text-xl cursor-pointer hover:text-white transition" />
              
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                <BiMicrophone className="text-gray-500 text-xl cursor-pointer hover:text-white transition" />
                <button 
                  onClick={sendMessage} 
                  disabled={!input.trim() || isLoading} 
                  className="bg-white text-black rounded-full p-3 hover:bg-gray-200 transition disabled:opacity-40 cursor-pointer"
                >
                  <IoSend className="text-lg" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Chat Layout (With Messages)
          <>
            <div className="flex-1 overflow-y-auto p-4 scroll-smooth" ref={chatRef}>
              <div className="max-w-[800px] mx-auto flex flex-col gap-6 pb-4">
                {currentChat?.messages.map((msg, idx) => (
                  <ChatMessage key={idx} role={msg.role} content={msg.content} />
                ))}
                {isLoading && <LoadingDots />}
              </div>
            </div>

            <div className="p-4 flex-shrink-0 relative z-10">
              <div className="relative max-w-[800px] mx-auto">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full h-16 text-white border border-zinc-700 rounded-3xl pl-14 pr-32 text-base bg-zinc-900/50 focus:outline-none focus:border-white focus:ring-1 focus:ring-white placeholder:text-gray-500 transition"
                  placeholder="Message NovaForge..."
                />
                <IoAttachOutline className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 text-xl cursor-pointer hover:text-white transition" />
                
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  <BiMicrophone className="text-gray-500 text-xl cursor-pointer hover:text-white transition" />
                  <button 
                    onClick={sendMessage} 
                    disabled={!input.trim() || isLoading} 
                    className="bg-white text-black rounded-full p-3 hover:bg-gray-200 transition disabled:opacity-40 cursor-pointer"
                  >
                    <IoSend className="text-lg" />
                  </button>
                </div>
              </div>
              <div className="text-center mt-3 text-xs text-gray-500">
                NovaForge can make mistakes. Consider verifying important information.
              </div>
            </div>
          </>
        )}
       </main>
    </div>
  );
};

export default MainPg;