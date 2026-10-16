import {useEffect, useRef, useState} from "react";
import { loadKakaoMaps } from "../services/kakaoMapService";
import "./MapScreen.css";

export default function MapScreen(){
    const mapRef=useRef(null);
    const [error,setError]=useState("");

    useEffect(()=>{
        let cancelled=false;

        async function initMap() {
            try{
                const kakao = await loadKakaoMaps();

                if (cancelled||!mapRef.current) return;
                const options = {
                    center: new kakao.maps.LatLng(37.642952, 127.105476),level: 4,
                };

                new kakao.maps.Map(mapRef.current, options);
            }catch(err){
                if(!cancelled){
                    setError(err.message||"지도를 불러오지 못했습니다");
                    console.error("그건말이지... : (지도불러오기실패)",err);
                }
            }
        }
        initMap();

        return ()=>{
            cancelled=true;
        };
    }, []);

    return (
         <main className="map-screen">
      <div ref={mapRef} className="map-canvas" />

      {error && (
        <div className="map-error">
          지도를 불러오지 못했습니다: {error}
        </div>
      )}
    </main>
    )
}