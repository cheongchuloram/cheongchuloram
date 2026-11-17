import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import { getAddressFromCoords } from "../services/kakaoMapService";
import "./MapScreen.css";

const initialMembers = [
];

export default function MapScreen() {
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);

    const [isSelectingLocation, setIsSelectingLocation] = useState(false);

    const handleConfirmLocation = (locationData) => {

        setMembers((prevMembers) =>
            )
        );
        }
    };

    const handleMapClick = async ({ lat, lng }) => {

        try {

        setCurrentLocation(clickedLocation);

        setMembers((prevMembers) =>
            )
        );

        setIsSelectingLocation(false);
            );
        }
        }
    };

    return (
        <main className="map-screen">
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                members={members}
                onMapClick={handleMapClick}
            />

            <div className="top-buttons">
            </div>

                <button
                    style={{
                        padding: "12px 18px",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                    }}
                >
                </button>
            </div>

            <RoomCard
                title="민지 생일파티 🎂"
                code="123135"
                members={members}
            />

            {isLocationOpen && (
                <LocationModal
                    onConfirm={handleConfirmLocation}
                    setPlaces={setPlaces}
                />
            )}
        </main>
    );
}