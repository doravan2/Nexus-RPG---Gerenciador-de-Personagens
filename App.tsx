import React, { useState, useEffect, useRef } from 'react';
import { Character, Tab, RPGItem, Group } from './types';
import * as Icons from './components/Icons';
import { compressImage } from './utils/imageUtils';
import { loginWithGoogle, logoutUser, subscribeToAuthChanges, isConfigured } from './services/firebase';

// --- Configuration ---
const DEFAULT_PORTRAIT_URL = "https://placehold.co/400x400/1e293b/d97706?text=Avatar";

// Imagens padrão atualizadas
const DEFAULT_IMG_HOME_CHARS = "https://images.unsplash.com/photo-1629813824387-9b877f240292?q=80&w=2070&auto=format&fit=crop"; 
const DEFAULT_IMG_HOME_GROUPS = "https://images.unsplash.com/photo-1598556776374-2c35698b6f33?q=80&w=2070&auto=format&fit=crop";

// --- Default Data ---
const DEFAULT_CHAR: Character = {
  id: '',
  name: 'Novo Personagem',
  bio: '',
  portraitUrl: DEFAULT_PORTRAIT_URL,
  attributes: { agi: 1, for: 1, int: 1, vig: 1, per: 1 },
  images: [],
  items: [],
  abilities: [],
  skills: [],
  powers: []
};

// --- Helper Components ---
const Button = ({ children, onClick, variant = 'primary', className = '', disabled = false, as = 'button', type = "button", ...props }: any) => {
  const baseStyle = "px-3 py-1.5 sm:px-4 sm:py-2 rounded font-medium transition-all duration-200 flex items-center gap-2 cursor-pointer text-sm sm:text-base justify-center select-none";
  const variants = {
    primary: "bg-rpg-accent hover:bg-amber-500 text-white shadow-lg shadow-amber-900/20",
    secondary: "bg-rpg-panel hover:bg-slate-700 text-rpg-text border border-slate-700",
    danger: "bg-red-900/50 hover:bg-red-800 text-red-200 border border-red-900",
    ghost: "bg-transparent hover:bg-white/5 text-rpg-muted hover:text-white"
  };
  const Component = as;
  return (
    <Component 
      onClick={onClick} disabled={disabled} type={type}
      className={`${baseStyle} ${variants[variant as keyof typeof variants]} ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      {...props}
    >
      {children}
    </Component>
  );
};

const Input = ({ label, value, onChange, type = "text", placeholder = "", className = "" }: any) => (
  <div className={`flex flex-col gap-1 ${className}`}>
    {label && <label className="text-[10px] sm:text-xs uppercase tracking-wider text-rpg-muted font-bold">{label}</label>}
    <input 
      type={type} value={value} onChange={onChange} placeholder={placeholder}
      className="bg-slate-900/50 border border-slate-700 rounded p-1.5 sm:p-2 text-sm text-rpg-text focus:border-rpg-accent focus:outline-none transition-colors"
    />
  </div>
);

const TextArea = ({ label, value, onChange, placeholder = "", className = "", rows = 3 }: any) => (
  <div className={`flex flex-col gap-1 ${className}`}>
    {label && <label className="text-[10px] sm:text-xs uppercase tracking-wider text-rpg-muted font-bold">{label}</label>}
    <textarea 
      rows={rows} value={value} onChange={onChange} placeholder={placeholder}
      className="bg-slate-900/50 border border-slate-700 rounded p-2 text-sm text-rpg-text focus:border-rpg-accent focus:outline-none transition-colors resize-y"
    />
  </div>
);

// --- Component: Interactive Image (Long Press for Lightbox) ---
interface TouchImageProps {
  src: string;
  alt: string;
  className?: string;
  onLongPress: () => void;
  onClick: () => void;
}

const TouchImage: React.FC<TouchImageProps> = ({ src, alt, className, onLongPress, onClick }) => {
    const timerRef = useRef<any>(null);
    const isLongPress = useRef(false);

    const startPress = () => {
        isLongPress.current = false;
        timerRef.current = setTimeout(() => {
            isLongPress.current = true;
            onLongPress();
        }, 500);
    };

    const endPress = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const handleClick = () => {
        if (!isLongPress.current) onClick();
    };

    return (
        <img 
            src={src} 
            alt={alt} 
            className={`${className} cursor-pointer select-none touch-manipulation`}
            onMouseDown={startPress}
            onTouchStart={startPress}
            onMouseUp={endPress}
            onTouchEnd={endPress}
            onClick={handleClick}
            onContextMenu={(e) => e.preventDefault()}
            draggable={false}
        />
    );
};

// --- Component: Selectable Card ---
interface SelectableCardProps {
  children: React.ReactNode;
  onClick: () => void;
  onLongPress: () => void;
  onMenuClick: () => void; // New prop for the 3-dots menu
  isSelected: boolean;
  isSelectionMode: boolean;
  className?: string;
}

const SelectableCard: React.FC<SelectableCardProps> = ({ children, onClick, onLongPress, onMenuClick, isSelected, isSelectionMode, className }) => {
    const timerRef = useRef<any>(null);
    const isLongPress = useRef(false);
    const startPos = useRef({ x: 0, y: 0 });

    const startPress = (e: React.MouseEvent | React.TouchEvent) => {
        if (isSelectionMode) return; // Don't trigger long press if already in selection mode

        isLongPress.current = false;
        const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
        startPos.current = { x: clientX, y: clientY };

        timerRef.current = setTimeout(() => {
            isLongPress.current = true;
            onLongPress();
        }, 500);
    };

    const cancelPress = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
         if (!timerRef.current) return;
         const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
         const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
         
         if (Math.abs(clientX - startPos.current.x) > 10 || Math.abs(clientY - startPos.current.y) > 10) {
             cancelPress();
         }
    };

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isLongPress.current) {
            onClick();
        }
    };

    return (
        <div 
            className={`${className} select-none touch-manipulation relative transition-all duration-200 ${isSelected ? 'ring-4 ring-rpg-accent ring-offset-2 ring-offset-slate-900 transform scale-95' : ''}`}
            onMouseDown={startPress}
            onTouchStart={startPress}
            onMouseUp={cancelPress}
            onTouchEnd={cancelPress}
            onMouseMove={handleMove}
            onTouchMove={handleMove}
            onClick={handleClick}
            onContextMenu={(e) => { e.preventDefault(); }}
        >
            {/* Selection Checkmark Overlay */}
            {isSelected && (
                <div className="absolute inset-0 bg-rpg-accent/20 z-30 pointer-events-none flex items-center justify-center">
                    <div className="bg-rpg-accent text-white rounded-full p-2 shadow-lg">
                        <Icons.CheckCircleIcon className="w-8 h-8" />
                    </div>
                </div>
            )}
            
            {/* Three Dots Menu Button (Visible if not in Selection Mode) */}
            {!isSelectionMode && (
                <button 
                    onClick={(e) => { e.stopPropagation(); onMenuClick(); }}
                    className="absolute top-2 right-2 z-20 bg-black/50 hover:bg-black/80 text-white p-1.5 rounded-full backdrop-blur-sm transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                    <Icons.MoreVerticalIcon className="w-5 h-5" />
                </button>
            )}

            {children}
        </div>
    );
};

// --- Component: Login Screen ---
const LoginScreen = ({ onLogin, isLoggingIn, error }: { onLogin: () => void, isLoggingIn: boolean, error: string | null }) => {
    const [showDomainHelp, setShowDomainHelp] = useState(false);
    // Detecta se o erro é especificamente sobre domínio
    const isDomainError = error && (error.includes('auth/unauthorized-domain') || error.includes('unauthorized domain'));

    return (
        <div className="min-h-screen bg-rpg-dark flex flex-col items-center justify-center p-4 relative overflow-hidden">
            {/* Background ambience */}
            <div className="absolute inset-0 z-0 opacity-20 bg-[url('https://images.unsplash.com/photo-1519074069444-1ba4fff66d16?q=80&w=2574&auto=format&fit=crop')] bg-cover bg-center animate-pulse duration-10000"></div>
            <div className="absolute inset-0 z-0 bg-gradient-to-t from-rpg-dark via-rpg-dark/80 to-transparent"></div>

            {/* Helper Modal/Card for Domain Info */}
            {showDomainHelp && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn" onClick={() => setShowDomainHelp(false)}>
                     <div className="bg-slate-800 border border-rpg-accent rounded-xl p-6 max-w-md w-full shadow-2xl relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowDomainHelp(false)} className="absolute top-3 right-3 text-slate-400 hover:text-white"><Icons.XIcon className="w-5 h-5" /></button>
                        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Icons.ShieldIcon className="w-5 h-5 text-rpg-accent" /> Autorizar Domínio</h3>
                        
                        <p className="text-sm text-slate-300 mb-3">Para fazer login, o Firebase exige que este domínio esteja autorizado.</p>
                        
                        <div className="bg-black/50 p-3 rounded border border-slate-600 mb-4">
                            <label className="text-[10px] uppercase text-slate-500 font-bold block mb-1">Copie este endereço:</label>
                            <code 
                                className="block text-green-400 font-mono text-sm break-all select-all cursor-pointer hover:bg-white/5 p-1 rounded transition-colors"
                                onClick={() => navigator.clipboard.writeText(window.location.hostname)}
                                title="Clique para copiar"
                            >
                                {window.location.hostname}
                            </code>
                        </div>

                        <div className="text-xs text-slate-400 space-y-2">
                            <p>1. Vá no <a href="https://console.firebase.google.com/" target="_blank" className="text-rpg-accent underline">Firebase Console</a>.</p>
                            <p>2. Menu <strong>Authentication</strong> &gt; <strong>Settings</strong> &gt; <strong>Authorized domains</strong>.</p>
                            <p>3. Clique em "Add domain" e cole o endereço acima.</p>
                        </div>
                        
                        <div className="mt-6 flex justify-end">
                            <Button onClick={() => setShowDomainHelp(false)}>Entendi</Button>
                        </div>
                     </div>
                </div>
            )}

            <div className="relative z-10 max-w-md w-full bg-slate-800/50 backdrop-blur-md border border-slate-700 p-8 rounded-2xl shadow-2xl flex flex-col items-center text-center space-y-8 animate-fadeIn">
                
                <div className="space-y-2">
                    <div className="bg-gradient-to-br from-amber-500 to-amber-700 p-4 rounded-full w-20 h-20 mx-auto flex items-center justify-center shadow-lg shadow-amber-900/50 mb-4">
                         <Icons.CrossedSwordsIcon className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-4xl font-black text-white tracking-tighter drop-shadow-lg">Nexus RPG</h1>
                    <p className="text-slate-300 text-lg">Seu grimório digital para aventuras épicas.</p>
                </div>

                <div className="w-full space-y-4 pt-4 border-t border-slate-700/50">
                    <p className="text-sm text-slate-400 font-medium uppercase tracking-wide">Entre para acessar suas fichas</p>
                    
                    {error && (
                        <div className={`text-left text-xs p-3 rounded border ${isDomainError ? 'bg-amber-900/30 border-amber-500 text-amber-100' : 'bg-red-900/50 border-red-500 text-red-200'}`}>
                            {isDomainError ? (
                                <div>
                                    <strong className="block mb-1 text-sm"><Icons.ShieldIcon className="w-3 h-3 inline mr-1"/> Domínio Não Autorizado</strong>
                                    O Firebase bloqueou este acesso.
                                    <button onClick={() => setShowDomainHelp(true)} className="mt-2 block w-full bg-amber-600 hover:bg-amber-500 text-white py-1 px-2 rounded font-bold text-center transition-colors">
                                        Ver endereço para autorizar
                                    </button>
                                </div>
                            ) : (
                                error
                            )}
                        </div>
                    )}

                    <button 
                        onClick={onLogin}
                        disabled={isLoggingIn}
                        className="w-full bg-white hover:bg-slate-100 text-slate-800 font-bold py-3 px-4 rounded-lg shadow-lg flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-wait"
                    >
                        {isLoggingIn ? (
                             <div className="w-5 h-5 border-2 border-slate-800 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                             <Icons.GoogleIcon className="w-6 h-6" />
                        )}
                        <span>{isLoggingIn ? 'Entrando...' : 'Entrar com Google'}</span>
                    </button>
                    
                    <p className="text-xs text-slate-500 mt-4">
                        Ao continuar, você concorda com os <a href="#" className="text-slate-400 underline hover:text-white">Termos de Serviço</a> e <a href="#" className="text-slate-400 underline hover:text-white">Privacidade</a>.
                    </p>
                </div>
            </div>
            
            <div className="absolute bottom-4 text-slate-600 text-xs text-center">
                &copy; 2024 Nexus RPG. Forge Your Legend.
            </div>
        </div>
    );
};

// --- Main Application ---
export default function App() {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  
  // Custom Home Images State
  const [homeImages, setHomeImages] = useState<{ chars: string; groups: string }>({
      chars: DEFAULT_IMG_HOME_CHARS,
      groups: DEFAULT_IMG_HOME_GROUPS
  });

  // User Session State
  const [user, setUser] = useState<{ name: string; email: string; photoUrl: string } | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true); // Start true to check session
  const [authError, setAuthError] = useState<string | null>(null);

  // Navigation State
  const [viewMode, setViewMode] = useState<'HOME' | 'CHAR_LIST' | 'GROUP_LIST' | 'GROUP_DETAILS' | 'CHARACTER' | 'CREATE_GROUP'>('HOME');
  
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<Tab>(Tab.OVERVIEW);
  
  // Selection Mode State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // UI State
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); 
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  
  // Modals
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; confirmLabel?: string; cancelLabel?: string } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ type: 'CHAR' | 'GROUP', id: string, name: string } | null>(null);

  // Upload Logic
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUploadCallback, setPendingUploadCallback] = useState<((url: string) => void) | null>(null);

  // Create Group Form State
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupImage, setNewGroupImage] = useState<string | null>(null);
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);

  // Image Expansion
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);

  // --- Persistence & Auth Listener ---
  useEffect(() => {
    // 1. Setup Auth Listener
    let unsubscribe: any;
    if (isConfigured) {
        unsubscribe = subscribeToAuthChanges((firebaseUser) => {
            if (firebaseUser) {
                setUser({
                    name: firebaseUser.displayName || 'Aventureiro',
                    email: firebaseUser.email || '',
                    photoUrl: firebaseUser.photoURL || DEFAULT_PORTRAIT_URL
                });
            } else {
                setUser(null);
            }
            setIsAuthLoading(false);
        });
    } else {
        // If not configured, check for mock persistence or just stop loading
        const savedUser = localStorage.getItem('nexus_user_session');
        if (savedUser) {
             try { setUser(JSON.parse(savedUser)); } catch(e) {}
        }
        setIsAuthLoading(false);
    }

    // 2. Load Data
    const savedChars = localStorage.getItem('rpg_nexus_chars_v3');
    const savedGroups = localStorage.getItem('rpg_nexus_groups_v1');
    const savedHomeImages = localStorage.getItem('rpg_nexus_home_imgs_v1');

    if (savedChars) try { setCharacters(JSON.parse(savedChars)); } catch (e) { console.error(e); }
    if (savedGroups) try { setGroups(JSON.parse(savedGroups)); } catch (e) { console.error(e); }
    if (savedHomeImages) try { setHomeImages(JSON.parse(savedHomeImages)); } catch (e) { console.error(e); }

    return () => {
        if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (characters.length === 0 && !localStorage.getItem('rpg_nexus_chars_v3')) return;
    setIsSaving(true);
    const timeoutId = setTimeout(() => {
      try {
        localStorage.setItem('rpg_nexus_chars_v3', JSON.stringify(characters));
        localStorage.setItem('rpg_nexus_groups_v1', JSON.stringify(groups));
        localStorage.setItem('rpg_nexus_home_imgs_v1', JSON.stringify(homeImages));
        setErrorMsg(null);
        setIsSaving(false);
      } catch (e: any) {
        setIsSaving(false);
        if (e.name === 'QuotaExceededError' || e.code === 22) setErrorMsg("Espaço cheio! Apague imagens antigas.");
        else setErrorMsg("Erro ao salvar dados.");
      }
    }, 1000);
    return () => clearTimeout(timeoutId);
  }, [characters, groups, homeImages]);

  // Close create menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (createMenuRef.current && !createMenuRef.current.contains(event.target as Node)) {
        setIsCreateMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // --- Auth Logic ---
  const handleGoogleLogin = async () => {
      setAuthError(null);
      setIsAuthLoading(true);

      if (!isConfigured) {
          // Fallback to simulation if user hasn't edited firebase.ts
          setTimeout(() => {
            const mockUser = {
                name: 'Viajante (Modo Teste)',
                email: 'teste@nexus.rpg',
                photoUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop'
            };
            setUser(mockUser);
            localStorage.setItem('nexus_user_session', JSON.stringify(mockUser));
            setIsAuthLoading(false);
            setAuthError("Modo Teste: Configure o Firebase em services/firebase.ts para login real.");
            setTimeout(() => setAuthError(null), 5000);
          }, 1500);
          return;
      }

      try {
          const firebaseUser = await loginWithGoogle();
          // State update happens in onAuthStateChanged
      } catch (error: any) {
          console.error("Login failed", error);
          setAuthError(error.message || "Falha ao conectar com Google.");
          setIsAuthLoading(false);
      }
  };

  const handleLogout = async () => {
      setConfirmModal({
          isOpen: true,
          title: "Sair da conta?",
          message: "Você precisará fazer login novamente para acessar seus dados.",
          onConfirm: async () => {
              if (isConfigured) {
                  await logoutUser();
              } else {
                  setUser(null);
                  localStorage.removeItem('nexus_user_session');
              }
              setConfirmModal(null);
              setIsSidebarOpen(false);
          }
      });
  };

  // --- Logic ---
  const selectedCharacter = characters.find(c => c.id === selectedCharId) || null;

  const updateCharacter = (updates: Partial<Character>) => {
    if (!selectedCharId) return;
    setCharacters(prev => prev.map(c => c.id === selectedCharId ? { ...c, ...updates } : c));
  };

  const updateGroup = (id: string, updates: Partial<Group>) => {
      setGroups(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  };

  const createCharacter = () => {
    const newChar: Character = { 
        ...DEFAULT_CHAR, 
        id: crypto.randomUUID(), 
        groupId: selectedGroupId || undefined, 
        images: [], items: [], abilities: [], skills: [], powers: [] 
    };
    setCharacters(prev => [...prev, newChar]);
    setSelectedCharId(newChar.id);
    setViewMode('CHARACTER');
    setActiveTab(Tab.OVERVIEW);
    setIsCreateMenuOpen(false);
    setIsSidebarOpen(false);
  };

  const startCreateGroup = () => {
    setNewGroupName('');
    setNewGroupImage(null);
    setNewGroupMembers([]);
    setViewMode('CREATE_GROUP');
    setIsCreateMenuOpen(false);
    setIsSidebarOpen(false);
  };

  const saveGroup = () => {
    if (!newGroupName.trim()) {
        setErrorMsg("O grupo precisa de um nome!");
        return;
    }
    const newGroupId = crypto.randomUUID();
    const newGroup: Group = { 
        id: newGroupId, 
        name: newGroupName,
        imageUrl: newGroupImage || undefined
    };
    
    // Add Group
    setGroups(prev => [...prev, newGroup]);
    
    // Update selected characters to belong to this group
    if (newGroupMembers.length > 0) {
        setCharacters(prev => prev.map(c => newGroupMembers.includes(c.id) ? { ...c, groupId: newGroupId } : c));
    }

    // Reset and go to dashboard with new group selected
    setSelectedGroupId(newGroupId);
    setViewMode('GROUP_DETAILS'); // Go to the new group
  };

  const duplicateCharacter = (id: string) => {
      const original = characters.find(c => c.id === id);
      if (!original) return;
      const copy: Character = {
          ...original,
          id: crypto.randomUUID(),
          name: `${original.name} (Cópia)`,
          // Images with IDs need new IDs if deeply nested, but generic list implies simple ref.
          // For safety in React keys, let's regenerate image list IDs if they exist
          images: original.images.map(img => ({ ...img, id: crypto.randomUUID() })),
          items: original.items.map(item => ({ ...item, id: crypto.randomUUID() })),
          abilities: original.abilities.map(a => ({ ...a, id: crypto.randomUUID() })),
          skills: original.skills.map(s => ({ ...s, id: crypto.randomUUID() })),
          powers: original.powers.map(p => ({ ...p, id: crypto.randomUUID() }))
      };
      setCharacters(prev => [...prev, copy]);
  };

  const duplicateGroup = (id: string) => {
      const original = groups.find(g => g.id === id);
      if (!original) return;
      const copy: Group = {
          ...original,
          id: crypto.randomUUID(),
          name: `${original.name} (Cópia)`
      };
      setGroups(prev => [...prev, copy]);
      // Note: We do not automatically duplicate members into the new group, 
      // as characters can usually belong to one group or logic gets complex.
      // They remain in original group.
  };

  const handleDeleteCharacterRequest = (id: string) => {
    setConfirmModal({
        isOpen: true,
        title: "Apagar Personagem",
        message: "Tem certeza que deseja apagar este personagem? Esta ação não pode ser desfeita.",
        onConfirm: () => {
            setCharacters(prev => prev.filter(c => c.id !== id));
            if (selectedCharId === id) {
                setSelectedCharId(null);
                // Return to where we came from
                if (selectedGroupId) setViewMode('GROUP_DETAILS');
                else setViewMode('CHAR_LIST');
            }
            setConfirmModal(null);
        }
    });
  };

  const handleDeleteGroupRequest = (id: string, groupName: string) => {
      setConfirmModal({
          isOpen: true,
          title: "Apagar Grupo",
          message: `Tem certeza que deseja apagar o grupo "${groupName}"? Os personagens permanecerão, mas ficarão sem grupo.`,
          onConfirm: () => {
            setGroups(prev => prev.filter(g => g.id !== id));
            setCharacters(prev => prev.map(c => c.groupId === id ? { ...c, groupId: undefined } : c));
            if (selectedGroupId === id) setSelectedGroupId(null);
            setViewMode('GROUP_LIST');
            setConfirmModal(null);
          }
      });
  }

  // --- Multi-Selection Logic ---
  const toggleSelection = (id: string) => {
      if (selectedIds.includes(id)) {
          setSelectedIds(prev => prev.filter(item => item !== id));
      } else {
          setSelectedIds(prev => [...prev, id]);
      }
  };

  const clearSelection = () => setSelectedIds([]);

  const handleBulkDelete = (type: 'CHAR' | 'GROUP') => {
      setConfirmModal({
          isOpen: true,
          title: `Apagar ${selectedIds.length} Itens`,
          message: `Tem certeza que deseja apagar ${selectedIds.length} itens selecionados? Esta ação não pode ser desfeita.`,
          onConfirm: () => {
              if (type === 'CHAR') {
                  setCharacters(prev => prev.filter(c => !selectedIds.includes(c.id)));
              } else {
                  setGroups(prev => prev.filter(g => !selectedIds.includes(g.id)));
                  // Also detach characters from deleted groups
                  setCharacters(prev => prev.map(c => selectedIds.includes(c.groupId || '') ? { ...c, groupId: undefined } : c));
              }
              clearSelection();
              setConfirmModal(null);
          }
      });
  };

  // Unified File Upload Handler
  const initiateImageUpload = (callback: (url: string) => void) => {
      setConfirmModal({
          isOpen: true,
          title: "Alterar Imagem?",
          message: "Deseja escolher uma nova imagem da sua galeria?",
          confirmLabel: "Sim",
          cancelLabel: "Não",
          onConfirm: () => {
              setPendingUploadCallback(() => callback);
              setConfirmModal(null);
              setTimeout(() => {
                  if (fileInputRef.current) {
                      fileInputRef.current.value = ''; // Reset
                      fileInputRef.current.click();
                  }
              }, 100);
          }
      });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && pendingUploadCallback) {
      try {
        const compressedBase64 = await compressImage(file);
        pendingUploadCallback(compressedBase64);
      } catch (err) { 
          setErrorMsg("Erro ao processar imagem."); 
      }
      setPendingUploadCallback(null);
    }
  };

  // --- Renders ---
  
  // IF NOT LOGGED IN, SHOW LOGIN SCREEN
  if (!user && !isAuthLoading) {
      return <LoginScreen onLogin={handleGoogleLogin} isLoggingIn={isAuthLoading} error={authError} />;
  }

  // Loading Screen for Auth check
  if (isAuthLoading) {
      return (
          <div className="h-screen w-full bg-rpg-dark flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-rpg-accent border-t-transparent rounded-full animate-spin"></div>
          </div>
      );
  }

  const renderAttributes = () => {
    if (!selectedCharacter) return null;
    const { attributes } = selectedCharacter;
    const points = [
      { id: 'agi', label: 'AGI', x: 50, y: 10 },
      { id: 'for', label: 'FOR', x: 90, y: 38 },
      { id: 'int', label: 'INT', x: 75, y: 85 },
      { id: 'vig', label: 'VIG', x: 25, y: 85 },
      { id: 'per', label: 'PER', x: 10, y: 38 },
    ];
    const center = { x: 50, y: 50 };

    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] sm:min-h-[400px]">
        <div className="relative w-full max-w-[300px] sm:max-w-[400px] aspect-square select-none">
          <svg className="absolute inset-0 w-full h-full text-slate-700 pointer-events-none z-0" viewBox="0 0 100 100" preserveAspectRatio="none">
             {points.map(p => (<line key={`line-c-${p.id}`} x1={center.x} y1={center.y} x2={p.x} y2={p.y} stroke="currentColor" strokeWidth="0.5" />))}
             <polygon points={points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="2 2" className="opacity-50" />
          </svg>
          <div className="absolute w-[25%] h-[25%] rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center z-10 shadow-2xl" style={{ top: `${center.y}%`, left: `${center.x}%`, transform: 'translate(-50%, -50%)' }}>
            <span className="font-bold text-slate-500 text-[10px] sm:text-sm tracking-widest">ATTR</span>
          </div>
          {points.map((attr) => (
             <div key={attr.id} className="absolute flex flex-col items-center gap-1 z-20" style={{ top: `${attr.y}%`, left: `${attr.x}%`, transform: 'translate(-50%, -50%)' }}>
                <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-slate-800 border-2 border-rpg-accent flex items-center justify-center relative shadow-lg group hover:scale-110 transition-transform">
                    <input type="number" 
                      // @ts-ignore
                      value={attributes[attr.id]} 
                      // @ts-ignore
                      onChange={(e) => updateCharacter({ attributes: { ...attributes, [attr.id]: parseInt(e.target.value) || 0 } })} className="bg-transparent text-center text-xl sm:text-3xl font-bold w-full h-full text-white outline-none" />
                    <div className="absolute -top-3 bg-slate-900 text-rpg-accent text-[9px] sm:text-xs font-bold px-2 py-0.5 rounded border border-rpg-accent">{attr.label}</div>
                </div>
             </div>
          ))}
        </div>
      </div>
    );
  };

  const renderGenericList = <T extends { id: string, name: string }>(title: string, data: T[], field: keyof Character, renderItem: (item: T, update: (field: keyof T, val: any) => void, remove: () => void) => React.ReactNode, newItemTemplate: T) => {
    if (!selectedCharacter) return null;
    // @ts-ignore
    const addItem = () => updateCharacter({ [field]: [...data, { ...newItemTemplate, id: crypto.randomUUID() }] });
    // @ts-ignore
    const updateListItem = (id: string, k: keyof T, v: any) => updateCharacter({ [field]: data.map(item => item.id === id ? { ...item, [k]: v } : item) });
    // @ts-ignore
    const removeListItem = (id: string) => updateCharacter({ [field]: data.filter(item => item.id !== id) });

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center"><h3 className="text-lg sm:text-xl font-bold text-white">{title}</h3><Button onClick={addItem}><Icons.PlusIcon className="w-4 h-4" /> <span className="hidden sm:inline">Adicionar</span></Button></div>
            <div className="grid gap-3">{data.map(item => renderItem(item, (k, v) => updateListItem(item.id, k, v), () => removeListItem(item.id)))}</div>
        </div>
    );
  };

  // --- HOME SCREEN (The Two Big Cards) ---
  const renderHome = () => {
    // Agora mostra a contagem TOTAL de personagens
    const totalCount = characters.length;
    
    return (
      <div className="p-4 sm:p-8 h-full flex flex-col items-center justify-center animate-fadeIn">
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl h-[70vh] md:h-[60vh]">
            
            {/* CARD 1: PERSONAGENS */}
            <div 
              onClick={() => setViewMode('CHAR_LIST')}
              className="relative group cursor-pointer rounded-xl overflow-hidden shadow-2xl border border-slate-700 hover:border-rpg-accent transition-all hover:shadow-rpg-accent/20 hover:-translate-y-2 flex flex-col"
            >
               <div className="absolute inset-0 bg-slate-900 bg-gradient-to-br from-slate-800 to-slate-950">
                  <img 
                    src={homeImages.chars} 
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-500" 
                    alt="Personagens" 
                    onError={(e) => { e.currentTarget.style.display='none'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-transparent"></div>
               </div>
               
               {/* Upload Button Overlay - AUMENTADO PARA MOBILE */}
               <button 
                  onClick={(e) => { 
                      e.stopPropagation(); 
                      initiateImageUpload((url) => setHomeImages(prev => ({ ...prev, chars: url })));
                  }}
                  className="absolute top-3 right-3 sm:top-4 sm:right-4 p-4 sm:p-2 bg-black/60 hover:bg-black/80 rounded-full text-white/80 hover:text-white transition-all z-20 backdrop-blur-md shadow-lg border border-white/10"
                  title="Alterar Imagem de Capa"
               >
                  <Icons.EditIcon className="w-6 h-6 sm:w-4 sm:h-4" />
               </button>

               <div className="absolute bottom-0 left-0 right-0 p-6 z-10 flex justify-between items-end">
                  <div>
                    <h2 className="text-3xl font-bold text-white mb-1 group-hover:text-rpg-accent transition-colors">Personagens</h2>
                    <p className="text-slate-400 text-sm font-bold tracking-wider">TODOS</p>
                  </div>
                  {/* Contagem no canto inferior direito */}
                  <div className="bg-slate-950/80 backdrop-blur text-white px-3 py-1 rounded-full text-xs font-bold border border-slate-700">
                      {totalCount}
                  </div>
               </div>
            </div>

            {/* CARD 2: GRUPOS */}
            <div 
              onClick={() => setViewMode('GROUP_LIST')}
              className="relative group cursor-pointer rounded-xl overflow-hidden shadow-2xl border border-slate-700 hover:border-purple-500 transition-all hover:shadow-purple-500/20 hover:-translate-y-2 flex flex-col"
            >
               <div className="absolute inset-0 bg-slate-900 bg-gradient-to-br from-purple-950 to-slate-950">
                  <img 
                    src={homeImages.groups} 
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-500" 
                    alt="Grupos" 
                    onError={(e) => { e.currentTarget.style.display='none'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-transparent"></div>
               </div>
               
               {/* Upload Button Overlay - AUMENTADO PARA MOBILE */}
               <button 
                  onClick={(e) => { 
                      e.stopPropagation(); 
                      initiateImageUpload((url) => setHomeImages(prev => ({ ...prev, groups: url })));
                  }}
                  className="absolute top-3 right-3 sm:top-4 sm:right-4 p-4 sm:p-2 bg-black/60 hover:bg-black/80 rounded-full text-white/80 hover:text-white transition-all z-20 backdrop-blur-md shadow-lg border border-white/10"
                  title="Alterar Imagem de Capa"
               >
                  <Icons.EditIcon className="w-6 h-6 sm:w-4 sm:h-4" />
               </button>

               <div className="absolute bottom-0 left-0 right-0 p-6 z-10 flex justify-between items-end">
                  <div>
                    <h2 className="text-3xl font-bold text-white mb-1 group-hover:text-purple-400 transition-colors">Grupos</h2>
                    <p className="text-slate-400 text-sm font-bold tracking-wider">GUILDAS, CLÃS, SEITAS</p>
                  </div>
                  {/* Contagem no canto inferior direito */}
                  <div className="bg-slate-950/80 backdrop-blur text-white px-3 py-1 rounded-full text-xs font-bold border border-slate-700">
                      {groups.length}
                  </div>
               </div>
            </div>

         </div>
      </div>
    );
  };

  // --- LIST VIEWS (Specific Areas) ---
  const renderListArea = () => {
    // Determine context based on viewMode
    let title = "";
    let items: any[] = [];
    let isGroups = false;
    let contextGroupId: string | null = null;
    let headerImage: string | undefined = undefined;

    if (viewMode === 'CHAR_LIST') {
        title = "Todos os Personagens";
        items = characters; 
        isGroups = false;
    } else if (viewMode === 'GROUP_LIST') {
        title = "Seus Grupos";
        items = groups;
        isGroups = true;
    } else if (viewMode === 'GROUP_DETAILS' && selectedGroupId) {
        const grp = groups.find(g => g.id === selectedGroupId);
        title = grp ? grp.name : "Grupo";
        headerImage = grp?.imageUrl;
        items = characters.filter(c => c.groupId === selectedGroupId);
        isGroups = false;
        contextGroupId = selectedGroupId;
    }

    const isSelectionMode = selectedIds.length > 0;

    return (
        <div className="p-4 sm:p-8 overflow-y-auto h-full flex flex-col items-center animate-fadeIn">
            <div className="max-w-6xl w-full">
                
                {/* Header Area OR Bulk Actions Header */}
                <div className="flex flex-col items-center mb-8 pb-4 border-b border-slate-700 relative min-h-[50px] justify-center">
                    {isSelectionMode ? (
                        <div className="w-full flex items-center justify-between bg-rpg-accent/10 p-3 rounded-lg border border-rpg-accent/30 animate-fadeIn">
                            <div className="flex items-center gap-3">
                                <button onClick={clearSelection} className="p-2 hover:bg-white/10 rounded-full"><Icons.XIcon className="w-5 h-5" /></button>
                                <span className="font-bold text-rpg-accent">{selectedIds.length} Selecionado(s)</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="danger" className="text-sm px-3 py-1" onClick={() => handleBulkDelete(isGroups ? 'GROUP' : 'CHAR')}>
                                    <Icons.TrashIcon className="w-4 h-4" /> Apagar
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <button 
                                onClick={() => {
                                    if (viewMode === 'GROUP_DETAILS') setViewMode('GROUP_LIST');
                                    else setViewMode('HOME'); 
                                    setSelectedGroupId(null);
                                }}
                                className="absolute left-0 top-1 text-slate-400 hover:text-white flex items-center gap-2 transition-colors px-2 py-1 rounded hover:bg-slate-800"
                            >
                                <Icons.ChevronLeftIcon className="w-6 h-6" /> <span className="hidden sm:inline font-bold">Voltar</span>
                            </button>

                            {headerImage && (
                            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-slate-800 bg-black mb-3 shadow-2xl">
                                <TouchImage 
                                    src={headerImage} 
                                    alt={title} 
                                    className="w-full h-full object-cover"
                                    onLongPress={() => setExpandedImage(headerImage!)}
                                    onClick={() => initiateImageUpload((url) => {
                                        if (contextGroupId) {
                                            updateGroup(contextGroupId, { imageUrl: url });
                                        }
                                    })}
                                />
                            </div>
                            )}
                            
                            {/* Editable Title for Group Details */}
                            {viewMode === 'GROUP_DETAILS' && contextGroupId ? (
                                <input 
                                    type="text" 
                                    value={title} 
                                    onChange={(e) => updateGroup(contextGroupId!, { name: e.target.value })}
                                    className="bg-transparent border-b border-transparent hover:border-slate-600 focus:border-rpg-accent text-3xl font-bold text-white text-center mt-2 outline-none transition-colors w-full max-w-md placeholder-slate-600"
                                    placeholder="Nome do Grupo"
                                />
                            ) : (
                                <h2 className="text-3xl font-bold text-white text-center mt-2">{title}</h2>
                            )}
                        </>
                    )}
                </div>

                {/* Content Grid */}
                <div className="w-full">
                    {items.length === 0 ? (
                        <div className="text-center py-20 bg-slate-900/30 rounded-lg border border-slate-800 border-dashed mx-auto max-w-lg">
                            <Icons.ShieldSwordIcon className="w-16 h-16 mx-auto text-slate-600 mb-4" />
                            <p className="text-slate-400 text-lg">Nada encontrado aqui.</p>
                            <p className="text-slate-500 text-sm mt-2">Use o botão "Criar" para começar.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 justify-center">
                            {items.map(item => {
                                const isSelected = selectedIds.includes(item.id);
                                
                                if (isGroups) {
                                    const grp = item as Group;
                                    return (
                                        <SelectableCard 
                                            key={grp.id} 
                                            isSelected={isSelected}
                                            isSelectionMode={isSelectionMode}
                                            onClick={() => { 
                                                if (isSelectionMode) toggleSelection(grp.id);
                                                else { setSelectedGroupId(grp.id); setViewMode('GROUP_DETAILS'); }
                                            }} 
                                            onLongPress={() => toggleSelection(grp.id)}
                                            onMenuClick={() => setContextMenu({ type: 'GROUP', id: grp.id, name: grp.name })}
                                            className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700 hover:border-purple-500 hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group flex flex-col relative aspect-[3/4]"
                                        >
                                            <div className="absolute inset-0 bg-black">
                                                 {grp.imageUrl ? (
                                                    <img src={grp.imageUrl} alt={grp.name} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity" />
                                                 ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-slate-900"><Icons.ShieldIcon className="w-12 h-12 text-purple-900" /></div>
                                                 )}
                                                 <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
                                            </div>
                                            <div className="absolute bottom-0 w-full p-4 z-10 pointer-events-none">
                                                <h3 className="font-bold text-white truncate text-lg">{grp.name}</h3>
                                                <div className="flex justify-between items-center mt-1">
                                                    <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider">GRUPO</span>
                                                    <span className="text-xs bg-black/50 px-2 py-0.5 rounded text-white">{characters.filter(c => c.groupId === grp.id).length}</span>
                                                </div>
                                            </div>
                                        </SelectableCard>
                                    );
                                } else {
                                    const char = item as Character;
                                    return (
                                        <SelectableCard 
                                            key={char.id} 
                                            isSelected={isSelected}
                                            isSelectionMode={isSelectionMode}
                                            onClick={() => { 
                                                if (isSelectionMode) toggleSelection(char.id);
                                                else { setSelectedCharId(char.id); setViewMode('CHARACTER'); setActiveTab(Tab.OVERVIEW); }
                                            }}
                                            onLongPress={() => toggleSelection(char.id)}
                                            onMenuClick={() => setContextMenu({ type: 'CHAR', id: char.id, name: char.name })}
                                            className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700 hover:border-rpg-accent hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group flex flex-col shadow-lg"
                                        >
                                            <div className="aspect-square relative bg-slate-900 overflow-hidden">
                                                <img src={char.portraitUrl} alt={char.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent opacity-60"></div>
                                            </div>
                                            <div className="p-3">
                                                <h3 className="font-bold text-white truncate text-base">{char.name}</h3>
                                                <div className="flex gap-2 mt-2">
                                                    <span className="text-[10px] bg-slate-900 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 uppercase tracking-wide">
                                                        {char.groupId ? 'Membro' : 'Solitário'}
                                                    </span>
                                                </div>
                                            </div>
                                        </SelectableCard>
                                    );
                                }
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
  };

  const renderCreateGroupScreen = () => {
    return (
        <div className="flex-1 flex flex-col p-4 sm:p-8 overflow-y-auto bg-slate-900 animate-fadeIn">
            <div className="max-w-2xl mx-auto w-full">
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-purple-600/20 p-3 rounded-full text-purple-400">
                        <Icons.ShieldIcon className="w-8 h-8" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white">Criar Novo Grupo</h2>
                        <p className="text-slate-400 text-sm">Organize seus personagens em uma nova campanha ou facção.</p>
                    </div>
                </div>

                <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-xl space-y-6 flex flex-col items-center">
                    {/* Group Image Upload - Centralizado */}
                    <div className="flex justify-center w-full mb-2">
                         <div className="relative group flex flex-col items-center">
                            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-slate-600 bg-black flex items-center justify-center shadow-2xl">
                                {newGroupImage ? (
                                    <TouchImage 
                                        src={newGroupImage} 
                                        alt="Group" 
                                        className="w-full h-full object-cover"
                                        onLongPress={() => setExpandedImage(newGroupImage)}
                                        onClick={() => initiateImageUpload(setNewGroupImage)}
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center cursor-pointer" onClick={() => initiateImageUpload(setNewGroupImage)}>
                                        <Icons.ShieldIcon className="w-12 h-12 text-slate-600" />
                                    </div>
                                )}
                            </div>
                            {/* Overlay info if no image */}
                            {!newGroupImage && <div className="text-xs text-slate-500 mt-2 text-center font-medium">Toque para adicionar imagem</div>}
                         </div>
                    </div>

                    <div className="space-y-2 w-full">
                        <label className="text-xs uppercase tracking-wider text-rpg-muted font-bold">Nome do Grupo</label>
                        <input 
                            autoFocus
                            type="text" 
                            value={newGroupName} 
                            onChange={(e) => setNewGroupName(e.target.value)} 
                            placeholder="Ex: A Sociedade do Anel" 
                            className="w-full bg-slate-900 border border-slate-600 rounded p-3 text-lg text-white focus:border-rpg-accent focus:outline-none"
                        />
                    </div>

                    <div className="space-y-3 w-full">
                        <label className="text-xs uppercase tracking-wider text-rpg-muted font-bold flex justify-between">
                            <span>Selecionar Integrantes (Opcional)</span>
                            <span className="text-slate-500">{newGroupMembers.length} selecionado(s)</span>
                        </label>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-2 bg-slate-900/50 rounded border border-slate-700 custom-scrollbar w-full">
                            {characters.length === 0 && <div className="col-span-full text-center text-slate-500 py-4 text-sm">Sem personagens para adicionar.</div>}
                            {characters.map(char => {
                                const isSelected = newGroupMembers.includes(char.id);
                                return (
                                    <div 
                                        key={char.id}
                                        onClick={() => {
                                            if (isSelected) setNewGroupMembers(prev => prev.filter(id => id !== char.id));
                                            else setNewGroupMembers(prev => [...prev, char.id]);
                                        }}
                                        className={`cursor-pointer rounded-md overflow-hidden border-2 transition-all relative ${isSelected ? 'border-rpg-accent bg-slate-800' : 'border-transparent bg-slate-800 opacity-60 hover:opacity-100'}`}
                                    >
                                        <div className="aspect-square relative">
                                            <img src={char.portraitUrl} className="w-full h-full object-cover" alt={char.name}/>
                                            {isSelected && (
                                                <div className="absolute inset-0 bg-rpg-accent/40 flex items-center justify-center">
                                                    <div className="bg-white text-rpg-accent rounded-full p-1"><Icons.PlusIcon className="w-4 h-4 rotate-45" /></div>
                                                </div>
                                            )}
                                        </div>
                                        <div className="p-1 text-center text-xs font-bold truncate">{char.name}</div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex gap-4 pt-4 border-t border-slate-700 w-full">
                        <Button variant="ghost" onClick={() => setViewMode('GROUP_LIST')} className="flex-1">Cancelar</Button>
                        <Button variant="primary" onClick={saveGroup} className="flex-1">Salvar Grupo</Button>
                    </div>
                </div>
            </div>
        </div>
    );
  };

  // --- Component: Create Menu ---
  const CreateMenu = ({ mobile = false }) => (
      <div 
        ref={createMenuRef} 
        className={`${mobile ? 'bottom-full mb-3 right-0 origin-bottom-right' : 'bottom-full mb-2 left-0'} absolute w-48 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl overflow-hidden z-50 animate-fadeIn flex flex-col`}
      >
          {/* Using onMouseDown to prevent blur/focus loss from cancelling the click */}
          <button onMouseDown={(e) => { e.preventDefault(); createCharacter(); }} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-700 text-left transition-colors">
              <Icons.PlusIcon className="w-4 h-4 text-rpg-accent" />
              <span className="font-bold text-sm">Criar Personagem</span>
          </button>
          <div className="h-px bg-slate-700"></div>
          <button onMouseDown={(e) => { e.preventDefault(); startCreateGroup(); }} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-700 text-left transition-colors">
              <Icons.ShieldIcon className="w-4 h-4 text-purple-400" />
              <span className="font-bold text-sm">Criar Grupo</span>
          </button>
      </div>
  );

  return (
    <div className="flex h-screen bg-rpg-dark overflow-hidden font-sans text-slate-200 flex-col md:flex-row text-sm sm:text-base">
      
      {/* Global Hidden File Input */}
      <input 
          type="file" 
          accept="image/*" 
          className="hidden" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
      />

      {/* Custom Confirmation Modal */}
      {confirmModal && (
          <div className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
              <div className="bg-slate-800 border border-slate-600 rounded-lg p-6 max-w-sm w-full shadow-2xl space-y-4">
                  <h3 className="text-xl font-bold text-white">{confirmModal.title}</h3>
                  <p className="text-slate-300">{confirmModal.message}</p>
                  <div className="flex justify-end gap-3 pt-2">
                      <Button variant="ghost" onClick={() => setConfirmModal(null)}>{confirmModal.cancelLabel || 'Cancelar'}</Button>
                      <Button variant={confirmModal.confirmLabel === 'Sim' ? 'primary' : 'danger'} onClick={confirmModal.onConfirm}>
                          {confirmModal.confirmLabel || 'Confirmar'}
                      </Button>
                  </div>
              </div>
          </div>
      )}

      {/* Context Menu (Individual Item) */}
      {contextMenu && (
          <div className="fixed inset-0 z-[120] bg-black/80 flex flex-col justify-end sm:justify-center items-center backdrop-blur-sm animate-fadeIn" onClick={() => setContextMenu(null)}>
              <div className="bg-slate-800 border-t sm:border border-slate-700 rounded-t-xl sm:rounded-xl p-4 w-full sm:max-w-sm shadow-2xl animate-fadeIn space-y-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-700">
                       <div className="font-bold text-lg text-white truncate flex-1">{contextMenu.name}</div>
                       <button onClick={() => setContextMenu(null)} className="p-1 rounded-full bg-slate-700 text-slate-400"><Icons.XIcon className="w-5 h-5" /></button>
                  </div>
                  
                  {/* Option: Open/Edit */}
                  <button 
                    onClick={() => {
                        if(contextMenu.type === 'CHAR') { setSelectedCharId(contextMenu.id); setViewMode('CHARACTER'); }
                        else { setSelectedGroupId(contextMenu.id); setViewMode('GROUP_DETAILS'); }
                        setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-700 transition-colors text-left"
                  >
                      <div className="p-2 bg-blue-500/20 text-blue-400 rounded-full"><Icons.EditIcon className="w-5 h-5" /></div>
                      <span className="font-bold text-slate-200">Abrir / Editar</span>
                  </button>

                  {/* Option: Duplicate */}
                  <button 
                    onClick={() => {
                        if(contextMenu.type === 'CHAR') duplicateCharacter(contextMenu.id);
                        else duplicateGroup(contextMenu.id);
                        setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-700 transition-colors text-left"
                  >
                      <div className="p-2 bg-amber-500/20 text-amber-400 rounded-full"><Icons.PlusIcon className="w-5 h-5" /></div>
                      <span className="font-bold text-slate-200">Duplicar</span>
                  </button>

                  {/* Option: Delete */}
                  <button 
                    onClick={() => {
                        setContextMenu(null);
                        if(contextMenu.type === 'CHAR') handleDeleteCharacterRequest(contextMenu.id);
                        else handleDeleteGroupRequest(contextMenu.id, contextMenu.name);
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-red-900/30 transition-colors text-left group"
                  >
                      <div className="p-2 bg-red-500/20 text-red-400 group-hover:bg-red-500 group-hover:text-white rounded-full transition-colors"><Icons.TrashIcon className="w-5 h-5" /></div>
                      <span className="font-bold text-red-200">Apagar</span>
                  </button>
              </div>
          </div>
      )}

      {/* Lightbox */}
      {expandedImage && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 animate-fadeIn" onClick={() => setExpandedImage(null)}>
            <button onClick={(e) => { e.stopPropagation(); setExpandedImage(null); }} className="fixed top-6 right-6 z-[110] bg-white/10 hover:bg-white/20 text-white rounded-full p-3 backdrop-blur-md transition-all border border-white/20 shadow-xl"><Icons.XIcon className="w-8 h-8" /></button>
            <div className="relative max-w-full max-h-[90vh] flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                <img src={expandedImage} alt="Expanded" className="max-w-full max-h-[90vh] object-contain rounded-md shadow-2xl select-none" />
            </div>
        </div>
      )}

      {/* MOBILE HEADER with Safe Area Padding */}
      <div className="md:hidden bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 pb-2 pt-2 shrink-0 z-40 relative shadow-md select-none" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))', height: 'auto', minHeight: '3.5rem' }}>
         <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-md"><Icons.MenuIcon className="w-6 h-6" /></button>
         <h1 onClick={() => { setSelectedCharId(null); setViewMode('HOME'); setSelectedGroupId(null); }} className="text-rpg-accent font-bold text-base tracking-tighter flex items-center gap-2 cursor-pointer"><Icons.CrossedSwordsIcon className="w-5 h-5" /> Nexus RPG</h1>
      </div>

      {isSidebarOpen && <div className="fixed inset-0 bg-black/80 z-40 md:hidden backdrop-blur-sm transition-opacity" onClick={() => setIsSidebarOpen(false)} />}

      {/* Sidebar - Shows Context based on View */}
      <aside className={`fixed inset-y-0 left-0 z-50 bg-slate-900 border-r border-slate-800 flex flex-col h-full shadow-2xl transition-all duration-300 ease-in-out md:relative md:translate-x-0 md:shadow-none md:z-auto ${isSidebarOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'} md:w-64`}>
        <div className="p-4 border-b border-slate-800 flex items-center justify-between transition-all">
          <div onClick={() => { setSelectedCharId(null); setViewMode('HOME'); setSelectedGroupId(null); setIsSidebarOpen(false); }} className="flex items-center gap-2 overflow-hidden cursor-pointer hover:opacity-80 flex">
             <div className="text-rpg-accent"><Icons.CrossedSwordsIcon className="w-6 h-6" /></div>
             <h1 className="font-bold text-xl tracking-tighter whitespace-nowrap">Nexus RPG</h1>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-white"><Icons.XIcon className="w-6 h-6" /></button>
        </div>

        {/* User Profile Section (In Sidebar) */}
        {user && (
            <div className="p-4 border-b border-slate-800 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-slate-600">
                    <img src={user.photoUrl} alt="User" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-white truncate">{user.name}</div>
                    <div className="text-xs text-slate-500 truncate">{user.email}</div>
                </div>
                <button onClick={handleLogout} className="text-slate-400 hover:text-red-400 transition-colors p-1" title="Sair">
                    <Icons.LogOutIcon className="w-5 h-5" />
                </button>
            </div>
        )}

        {/* Content List Sidebar Logic */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 space-y-1 sm:space-y-2">
            
            <div onClick={() => { setViewMode('HOME'); setIsSidebarOpen(false); }} className={`p-2 rounded-lg cursor-pointer transition-all flex items-center gap-3 border ${viewMode === 'HOME' ? 'bg-slate-800 border-white/20 text-white' : 'border-transparent hover:bg-slate-800/50 text-slate-400'}`}>
                <Icons.ShieldSwordIcon className="w-5 h-5" />
                <span className="font-bold text-sm">Início</span>
            </div>

            {/* If in Groups, show Groups list in sidebar */}
            {(viewMode === 'GROUP_LIST' || viewMode === 'GROUP_DETAILS') && (
                <>
                    <div className="h-px bg-slate-800 my-2"></div>
                    <h3 className="text-[10px] font-bold text-purple-400 uppercase tracking-widest px-2 mb-1">Seus Grupos</h3>
                    {groups.map(g => (
                        <div 
                            key={g.id} 
                            onClick={() => { setSelectedGroupId(g.id); setViewMode('GROUP_DETAILS'); setIsSidebarOpen(false); }}
                            className={`flex items-center gap-2 py-2 px-2 rounded cursor-pointer transition-colors ${selectedGroupId === g.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                            <span className="truncate text-sm">{g.name}</span>
                        </div>
                    ))}
                </>
            )}

            {/* If in Characters, show quick list (Agora mostra TODOS) */}
            {(viewMode === 'CHAR_LIST' || viewMode === 'CHARACTER') && !selectedGroupId && (
                 <>
                    <div className="h-px bg-slate-800 my-2"></div>
                    <h3 className="text-[10px] font-bold text-rpg-accent uppercase tracking-widest px-2 mb-1">Personagens</h3>
                    {/* Lista TODOS os personagens, sem filtrar por !groupId */}
                    {characters.map(c => (
                         <div 
                            key={c.id} 
                            onClick={() => { setSelectedCharId(c.id); setViewMode('CHARACTER'); setIsSidebarOpen(false); }}
                            className={`flex items-center gap-2 py-2 px-2 rounded cursor-pointer transition-colors ${selectedCharId === c.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            <div className="w-5 h-5 rounded-full bg-black overflow-hidden shrink-0"><img src={c.portraitUrl} className="w-full h-full object-cover" /></div>
                            <span className="truncate text-sm">{c.name}</span>
                        </div>
                    ))}
                 </>
            )}

        </div>

        {/* Sidebar Footer (Desktop Create) */}
        <div className="p-4 border-t border-slate-800 mt-auto bg-slate-900 hidden md:block relative">
           {isCreateMenuOpen && <CreateMenu />}
            <Button onClick={() => setIsCreateMenuOpen(!isCreateMenuOpen)} className="w-full justify-center shadow-lg text-sm bg-amber-600 hover:bg-amber-500">
                <Icons.PlusIcon className="w-4 h-4" /> Criar
            </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative w-full">
        {/* Status Indicators */}
        <div className="absolute top-4 right-4 z-50 flex flex-col gap-2 items-end pointer-events-none">
          {isSaving && (<div className="bg-amber-600/90 text-white px-3 py-1 rounded-full text-xs font-bold animate-pulse shadow-lg flex items-center gap-2"><div className="w-2 h-2 bg-white rounded-full animate-bounce" /> Salvando...</div>)}
          {errorMsg && (<div className="bg-red-600 text-white px-4 py-2 rounded shadow-lg animate-bounce cursor-pointer pointer-events-auto" onClick={() => setErrorMsg(null)}>{errorMsg}</div>)}
        </div>

        {/* Mobile Floating Action Button (FAB) - HIDDEN WHEN CHARACTER SELECTED */}
        {!selectedCharId && viewMode !== 'CREATE_GROUP' && (
            <div className="md:hidden fixed bottom-6 right-6 z-50 flex flex-col items-end">
                {isCreateMenuOpen && <CreateMenu mobile />}
                <button 
                    onClick={() => setIsCreateMenuOpen(!isCreateMenuOpen)} 
                    className="bg-amber-600 text-white pl-4 pr-5 py-3 rounded-full shadow-2xl hover:bg-amber-500 active:scale-95 transition-all border-2 border-amber-400/20 flex items-center gap-2"
                >
                    <div className="bg-white/20 rounded-full p-1">
                        {isCreateMenuOpen ? <Icons.XIcon className="w-4 h-4" /> : <Icons.PlusIcon className="w-4 h-4" />}
                    </div>
                    <span className="font-bold text-sm tracking-wide uppercase">Criar</span>
                </button>
            </div>
        )}

        {/* --- VIEW LOGIC --- */}
        {viewMode === 'HOME' ? renderHome() :
         viewMode === 'CHAR_LIST' || viewMode === 'GROUP_LIST' || viewMode === 'GROUP_DETAILS' ? renderListArea() :
         viewMode === 'CREATE_GROUP' ? renderCreateGroupScreen() :
         selectedCharacter ? (
          <>
            <header className="bg-slate-800/80 border-b border-slate-700 p-3 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6 items-center sm:items-end backdrop-blur-sm z-10 relative">
               <button 
                  onClick={() => { setSelectedCharId(null); if(selectedGroupId) setViewMode('GROUP_DETAILS'); else setViewMode('CHAR_LIST'); }}
                  className="absolute left-2 top-2 sm:left-4 sm:top-4 text-slate-400 hover:text-white flex items-center gap-1 z-20 px-2 py-1 rounded hover:bg-white/5 transition-all"
               >
                 <Icons.ChevronLeftIcon className="w-6 h-6" />
                 <span className="hidden sm:inline font-bold text-sm">Voltar</span>
               </button>

               <div className="relative shrink-0 mt-8 sm:mt-0 sm:ml-28">
                  <div 
                      className="w-16 h-16 sm:w-28 sm:h-28 rounded-lg overflow-hidden border-2 sm:border-4 border-slate-700 shadow-2xl bg-slate-950 flex items-center justify-center transition-colors"
                  >
                    <TouchImage 
                        src={selectedCharacter.portraitUrl} 
                        alt={selectedCharacter.name} 
                        className="w-full h-full object-contain"
                        onLongPress={() => setExpandedImage(selectedCharacter.portraitUrl)}
                        onClick={() => initiateImageUpload((url) => updateCharacter({ portraitUrl: url }))}
                    />
                  </div>
               </div>
               <div className="flex-1 w-full space-y-2 text-center sm:text-left">
                    <div className="flex flex-col sm:flex-row items-center sm:items-end gap-2">
                        <input type="text" value={selectedCharacter.name} onChange={(e: any) => updateCharacter({ name: e.target.value })} className="bg-transparent border-b border-transparent hover:border-slate-600 focus:border-rpg-accent text-2xl sm:text-3xl font-bold text-white w-full text-center sm:text-left outline-none transition-colors"/>
                        {/* Group Selection Dropdown */}
                        <select 
                            value={selectedCharacter.groupId || ""} 
                            onChange={(e) => updateCharacter({ groupId: e.target.value || undefined })}
                            className="bg-slate-900 border border-slate-700 text-xs text-slate-400 rounded px-2 py-1 outline-none focus:border-rpg-accent"
                        >
                            <option value="">Sem Grupo</option>
                            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                    </div>
               </div>
               {/* Fixed Delete Button */}
               <Button variant="danger" onClick={() => handleDeleteCharacterRequest(selectedCharacter.id)} className="shrink-0 p-1.5 sm:px-4 text-xs sm:text-base"><Icons.TrashIcon className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Excluir</span></Button>
            </header>

            <nav className="flex overflow-x-auto bg-slate-900 border-b border-slate-700 shrink-0 hide-scrollbar">
              {Object.values(Tab).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 sm:px-6 py-3 sm:py-4 font-bold text-xs sm:text-sm uppercase tracking-wide border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${activeTab === tab ? 'border-rpg-accent text-rpg-accent bg-slate-800/50' : 'border-transparent text-rpg-muted hover:text-white hover:bg-white/5'}`}>{tab}</button>
              ))}
            </nav>

            <div className="flex-1 overflow-y-auto p-2 sm:p-8 bg-slate-900">
               <div className="max-w-4xl mx-auto pb-20">
                  {activeTab === Tab.OVERVIEW && (
                    <div className="space-y-4 sm:space-y-6 animate-fadeIn">
                       <h3 className="text-lg sm:text-xl font-bold text-white px-2">Biografia</h3>
                       <TextArea value={selectedCharacter.bio} onChange={(e: any) => updateCharacter({ bio: e.target.value })} rows={12} placeholder="Escreva a lenda do seu personagem aqui..." className="w-full font-serif text-sm sm:text-lg leading-relaxed text-slate-300 bg-slate-800/50 border-none shadow-inner p-4 sm:p-6"/>
                    </div>
                  )}

                  {activeTab === Tab.STATS && <div className="animate-fadeIn">{renderAttributes()}</div>}
                  
                  {activeTab === Tab.ITEMS && (
                    <div className="animate-fadeIn space-y-4">
                        <div className="flex justify-between items-center px-2"><h3 className="text-lg sm:text-xl font-bold text-white">Inventário</h3><Button onClick={() => updateCharacter({ items: [...selectedCharacter.items, { id: crypto.randomUUID(), name: 'Novo Item', description: '', quantity: 1 }] })}><Icons.PlusIcon className="w-4 h-4" /> <span className="hidden sm:inline">Adicionar</span></Button></div>
                        <div className="grid gap-3 sm:gap-4">
                            {selectedCharacter.items.map(item => (
                                <div key={item.id} className="bg-slate-800 p-3 rounded border border-slate-700 flex flex-row gap-3 sm:gap-4 items-start">
                                    <div className="w-20 h-20 sm:w-32 sm:h-32 bg-slate-900 rounded flex-shrink-0 relative border border-slate-700">
                                        {item.imageUrl ? (
                                            <TouchImage 
                                                src={item.imageUrl} 
                                                alt={item.name} 
                                                className="w-full h-full object-contain bg-black"
                                                onLongPress={() => setExpandedImage(item.imageUrl!)}
                                                onClick={() => initiateImageUpload((url) => {
                                                    const newItems = selectedCharacter.items.map(i => i.id === item.id ? { ...i, imageUrl: url } : i);
                                                    updateCharacter({ items: newItems });
                                                })}
                                            />
                                        ) : (
                                            <div 
                                                className="w-full h-full flex items-center justify-center text-slate-600 cursor-pointer"
                                                onClick={() => initiateImageUpload((url) => {
                                                    const newItems = selectedCharacter.items.map(i => i.id === item.id ? { ...i, imageUrl: url } : i);
                                                    updateCharacter({ items: newItems });
                                                })}
                                            >
                                                <Icons.BackpackIcon className="w-8 h-8" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <div className="flex gap-2"><Input className="flex-1" placeholder="Nome" value={item.name} onChange={(e: any) => { const newItems = selectedCharacter.items.map(i => i.id === item.id ? { ...i, name: e.target.value } : i); updateCharacter({ items: newItems }); }} /><Input className="w-12 sm:w-16" type="number" placeholder="#" value={item.quantity} onChange={(e: any) => { const newItems = selectedCharacter.items.map(i => i.id === item.id ? { ...i, quantity: parseInt(e.target.value) } : i); updateCharacter({ items: newItems }); }} /></div>
                                        <div className="flex gap-2 items-start"><TextArea className="flex-1" placeholder="Descrição" value={item.description} rows={2} onChange={(e: any) => { const newItems = selectedCharacter.items.map(i => i.id === item.id ? { ...i, description: e.target.value } : i); updateCharacter({ items: newItems }); }} /><div className="flex flex-col gap-1"><Button variant="danger" className="p-2" onClick={() => { const newItems = selectedCharacter.items.filter(i => i.id !== item.id); updateCharacter({ items: newItems }); }}><Icons.TrashIcon className="w-4 h-4" /></Button></div></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                  )}

                  {activeTab === Tab.ABILITIES && renderGenericList('Habilidades', selectedCharacter.abilities, 'abilities', (item, update, remove) => (<div key={item.id} className="bg-slate-800 p-3 sm:p-4 rounded border border-slate-700"><div className="flex justify-between mb-2 gap-2"><Input value={item.name} onChange={(e:any) => update('name', e.target.value)} placeholder="Nome" className="font-bold flex-1"/><Input value={item.cost || ''} onChange={(e:any) => update('cost', e.target.value)} placeholder="Custo" className="w-20 sm:w-24 text-right"/><button onClick={remove} className="text-red-400"><Icons.TrashIcon className="w-4 h-4"/></button></div><TextArea value={item.description} onChange={(e:any) => update('description', e.target.value)} placeholder="Efeito..."/></div>), { id: '', name: 'Nova Habilidade', description: '', cost: '' })}
                  {activeTab === Tab.SKILLS && renderGenericList('Perícias', selectedCharacter.skills, 'skills', (item, update, remove) => (<div key={item.id} className="bg-slate-800 p-2 sm:p-3 rounded border border-slate-700 flex items-center gap-2 sm:gap-4"><Input value={item.name} onChange={(e:any) => update('name', e.target.value)} placeholder="Nome" className="flex-1"/><Input value={item.attribute} onChange={(e:any) => update('attribute', e.target.value)} placeholder="Attr" className="w-14 sm:w-24"/><div className="flex flex-col gap-1 w-12 sm:w-16"><input type="number" value={item.level} onChange={(e) => update('level', parseInt(e.target.value))} className="bg-slate-900 border border-slate-600 rounded p-1.5 text-center font-bold text-rpg-accent w-full text-sm"/></div><button onClick={remove} className="text-red-400 p-2"><Icons.TrashIcon className="w-4 h-4"/></button></div>), { id: '', name: 'Nova Perícia', level: 0, attribute: '' })}
                  {activeTab === Tab.POWERS && renderGenericList('Poderes', selectedCharacter.powers, 'powers', (item, update, remove) => (<div key={item.id} className="bg-slate-800/80 p-3 sm:p-4 rounded-lg border border-purple-900/30 shadow-lg relative overflow-hidden"><div className="relative z-10 flex flex-col gap-3"><div className="flex flex-col sm:flex-row gap-2 sm:gap-4"><Input value={item.name} onChange={(e:any) => update('name', e.target.value)} placeholder="Nome do Poder" className="flex-1 font-bold"/><Input value={item.type} onChange={(e:any) => update('type', e.target.value)} placeholder="Tipo" className="w-full sm:w-1/3"/></div><TextArea value={item.description} onChange={(e:any) => update('description', e.target.value)} placeholder="Descrição..." rows={2}/><div className="flex justify-between items-center mt-2"><Input value={item.damage || ''} onChange={(e:any) => update('damage', e.target.value)} placeholder="Dano / Efeito" className="w-2/3"/><Button variant="danger" onClick={remove} className="text-xs px-2 h-8"><Icons.TrashIcon className="w-3 h-3"/></Button></div></div></div>), { id: '', name: 'Novo Poder', description: '', type: '', damage: '' })}

                  {activeTab === Tab.GALLERY && (
                    <div className="space-y-4 animate-fadeIn">
                       <div className="flex justify-between items-center px-2"><h3 className="text-lg sm:text-xl font-bold text-white">Galeria</h3><label className="cursor-pointer"><Button onClick={() => initiateImageUpload((url) => updateCharacter({ images: [...selectedCharacter.images, { id: crypto.randomUUID(), url: url, caption: '' }] }))}><Icons.ImageIcon className="w-4 h-4" /> <span className="hidden sm:inline">Adicionar</span></Button></label></div>
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{selectedCharacter.images.map((img, idx) => (
                         <div key={img.id} className="bg-slate-800 p-4 rounded border border-slate-700 group">
                            <div className="bg-slate-900 rounded overflow-hidden relative mb-4 border border-slate-700 flex items-center justify-center min-h-[200px]">
                                <TouchImage 
                                    src={img.url} 
                                    alt="Gallery" 
                                    className="w-auto h-auto max-w-full max-h-[500px] object-contain mx-auto"
                                    onLongPress={() => setExpandedImage(img.url)}
                                    onClick={() => {}} 
                                />
                                <button onClick={() => updateCharacter({ images: selectedCharacter.images.filter(i => i.id !== img.id) })} className="absolute top-2 right-2 bg-red-600 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"><Icons.TrashIcon className="w-4 h-4" /></button>
                            </div>
                            <Input placeholder="Legenda" value={img.caption} onChange={(e:any) => { const newImgs = [...selectedCharacter.images]; newImgs[idx].caption = e.target.value; updateCharacter({ images: newImgs }); }} />
                         </div>))}
                       </div>
                    </div>
                  )}
               </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}