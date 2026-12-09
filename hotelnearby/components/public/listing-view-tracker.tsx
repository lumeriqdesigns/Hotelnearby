'use client';
import { useEffect, useRef } from 'react';
export function ListingViewTracker({listingId}:{listingId:string}){const sent=useRef<string|null>(null);useEffect(()=>{if(sent.current===listingId)return;sent.current=listingId;const body=JSON.stringify({listing_id:listingId,type:'view'});if(navigator.sendBeacon){navigator.sendBeacon('/api/events',new Blob([body],{type:'application/json'}));}else{void fetch('/api/events',{method:'POST',headers:{'content-type':'application/json'},body,keepalive:true});}},[listingId]);return null;}
