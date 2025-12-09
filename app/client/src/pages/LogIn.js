import '../css/Register.css'
import { useState } from 'react';
import '../Firebase.js'
import { auth } from '../Firebase.js';
import { signInWithEmailAndPassword } from "firebase/auth";
import { useNavigate } from 'react-router-dom';

function LogIn() {
    
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('')

    const navigate = useNavigate();

    function handleSubmit() {

        signInWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
            // Signed in 
            const user = userCredential.user;
            navigate('/roadmap');
            setErrorMessage('')
            // ...
        })
        .catch((error) => {
            const errorCode = error.code;
            const errorMessage = error.message;
            setErrorMessage("Incorrect email or password")
        });
    }
    
    return (
        <div className="log-in-page register-page">
            <div className="center">
                <h2>Course Navigator</h2>
                <p className='login-text'>Account Login</p>
                <div className="input-fields">
                    <div className='email-section'>
                        <p>Email</p>
                        <input 
                        className='email-input' 
                        type='email' 
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)} 
                        placeholder='Email'></input>
                    </div>
                    <div className='password-section'>
                        <p>Password</p>
                        <input className='password-input' 
                            type='password' 
                            value={password} 
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder='Password'></input>
                        {errorMessage ? <div className='error-message'>{errorMessage}</div>: <div className='error-message'></div>}
                    </div>
                </div>
                <button className='login-button' onClick={handleSubmit}>Log In</button>
                <p className='footer-text'>Don't have an account? <a href='/sign-up'>Sign up</a></p>
            </div>
        </div>
    )
}

export default LogIn;
