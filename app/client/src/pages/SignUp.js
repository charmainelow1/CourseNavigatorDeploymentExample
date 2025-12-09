import '../css/Register.css'

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import '../Firebase';
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from '../Firebase.js';
import { createUser } from "../FirestoreServices";

function SignUp() {

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('')

    const navigate = useNavigate();

    async function handleSubmit() {   

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            const uid = user.uid;
            const userEmail = user.email;
            await createUser(uid, userEmail); //create user account in DB
            //TO FIX: if user account is created in authentication but firestore fails, roll it back
            setErrorMessage('')
            navigate('/profile');
        } catch (error) {
            const errorCode = error.code;
            
            if (errorCode === "auth/email-already-in-use") {
                setErrorMessage("This email is already registered. Please log in instead.")
            } else if (errorCode === "auth/invalid-email") {
                setErrorMessage("Please enter a valid email.")
            } else if (errorCode === "auth/invalid-password") {
                setErrorMessage("Your password must have at least 6 characters.")
            } else {
                setErrorMessage("Please ensure the entered email is valid and your password is at least 6 characters long.")
            }
        }
    }

    return (
        <div className="sign-up-page register-page">
            <div className='center'>
                <h2>Course Navigator</h2>
                <p className='login-text'>Create a Course Navigator account</p>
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
                        {errorMessage ? <div className='error-message'>{errorMessage}</div>: <div className='error-message'/>}
                    </div>
                </div>
                <button className='create-account-button'
                    onClick={handleSubmit}>Sign up</button>
                <p className='footer-text'>Already have an account? <a href='/'>Login</a></p>
            </div>
        </div>
    )
}

export default SignUp