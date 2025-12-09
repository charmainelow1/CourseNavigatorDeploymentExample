import '../css/ChatInterface.css'
import { useState, useEffect, useRef } from 'react'
import { readProfileInformation, updateChatHistory } from '../FirestoreServices'
import { useAuthContext } from '../context/AuthContext'
import ReactMarkdown from "react-markdown";
import ChatLoad from '../components/Loaders';
import { LoadPageSmall } from './LoadPage';
const API_BASE = process.env.REACT_APP_API_URL;

function ChatInterface() {

    const DEFAULT_MSG = [{
        user: "ai",
        message: "Hello! Ask me any questions relating to elective course recommendations (MPE/BDE) and I will try my best to offer personalized recommendations."
    }]

    const [input, setInput] = useState("")
    const [chatLog, setChatLog] = useState(DEFAULT_MSG)
    const { user } = useAuthContext();
    const [loading, setLoading] = useState(true);
    const [profileInfo, setProfileInfo] = useState();
    const [thinking, setThinking] = useState(false);

    useEffect(() => {
        const readProfile = async () => {
            const profileInfo = await readProfileInformation(user.uid);
            setProfileInfo(profileInfo);
            if (profileInfo.chatHistory) {
                setChatLog(profileInfo.chatHistory);
            } else {
                setChatLog(DEFAULT_MSG)
            }
            setLoading(false);
        }
        readProfile();
    }, [user]);

    async function handleSubmit(e) {
        e.preventDefault();
        setThinking(true)

        const newChatLog = [...chatLog, { user: "human", message: `${input}`}];
        setChatLog(newChatLog);
        setInput("");

        let specialisation = "None"
        if (profileInfo.specialisationOne !== "" || profileInfo.specialisationOne !== "None") {
            specialisation = profileInfo.specialisationOne
            if (profileInfo.specialisationTwo !== "" || profileInfo.specialisationTwo !== "None") {
            specialisation += ", " + profileInfo.specialisationTwo
        }}

        const payload = JSON.stringify({
            query: newChatLog.at(-1).message,
            profile: {
                degreeCode: profileInfo.degreeCode,
                degree: profileInfo.degreeTitle,
                specialisation: specialisation
            },
            chat_history: JSON.stringify(chatLog)
        })
        
        //fetch response
        const response = await fetch(`${API_BASE}/api/message`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: payload
        });

        const data = await response.json();
        setThinking(false);
        const updatedChatLog = [...newChatLog, {user: "ai", message:`${data.message}`}]
        setChatLog(updatedChatLog);
        updateChatHistory(user.uid, updatedChatLog);
    }

    //placeholder stream logic
    const [placeholderValue, setPlaceholderValue] = useState("")
    const [placeholderIndex, setPlaceHolderIndex] = useState(0)
    const [charIndex, setCharIndex] = useState(0)


    useEffect(() => {
        const placeholders = [
            "What courses will best equip me with skills needed for a Software Engineer?",
            "Can you recommend me BDE courses relating to history?",
            "What MPE courses can teach me about cybersecurity principles?"
        ]

        const placeholder = placeholders[placeholderIndex];

        if (charIndex < placeholder.length) {
            const timeout = setTimeout(() => {
                setPlaceholderValue(placeholder.slice(0, charIndex + 1));
                setCharIndex(charIndex + 1);
            }, 80);
            return () => clearTimeout(timeout);
        } else {
            const timeout = setTimeout(() => {
                setPlaceholderValue(0);
                setCharIndex(0);
                setPlaceHolderIndex((i) => (i+1) % placeholders.length);
            }, 3000)
            return () => clearTimeout(timeout);
        }

    }, [charIndex, placeholderIndex])

    //automatic scroll
    const endRef = useRef(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behaviour: "smooth" });
    }, [chatLog])

    if (loading) return <LoadPageSmall />
    return (
        <div className="chat-interface">
            <div className='top-chat-buttons'>
                <button className='clear-chat-button'
                  onClick={()=>{
                    updateChatHistory(user.uid, DEFAULT_MSG);
                    setChatLog(DEFAULT_MSG);
                  }}
                >Clear Chat</button>
            </div>

            <div className="scrollable">
                <div className="messages-area">
                    {chatLog && chatLog.map(({user, message}, index) => {
                        return <Message key={index} user={user} text={message} />
                    })}
                    {thinking && <div className='chat-loader'><ChatLoad/></div>}
                    <div ref={endRef} />
                </div>
            </div>

            <div className="chat-input-area">
                <div className="text-area">
                    <form onSubmit={handleSubmit}>
                        <input className="text-input" 
                            value={input} 
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={placeholderValue}></input>
                    </form>
                </div>
            </div>
        </div>
    )
}

function Message({ user, text }) {
    return (
        <div className={`message ${user}`}>
            <ReactMarkdown>{ text }</ReactMarkdown>
        </div>
    )
}


export default ChatInterface;