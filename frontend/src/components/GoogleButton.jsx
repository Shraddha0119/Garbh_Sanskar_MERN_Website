import React from 'react';
import {GoogleLogin} from '@react-oauth/google';
export default function GoogleButton({enabled,mode,onSuccess,onError}){if(!enabled)return <button className="google-unavailable" type="button" disabled><span className="google-g">G</span> {mode==='register'?'Sign up with Google':'Continue with Google'} <small>Setup required</small></button>;return <div className="google-login"><GoogleLogin onSuccess={onSuccess} onError={onError} text={mode==='register'?'signup_with':'continue_with'} shape="rectangular" size="large" width="400"/></div>}
