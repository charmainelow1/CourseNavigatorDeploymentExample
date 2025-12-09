import '../css/SpecFilters.css';
import { useState, useEffect } from 'react';
import { degreeCodeToSpecialisation } from '../data/degreeCodeToSpecialisation';

function SpecFilters ({profileInfo, selectedSpecialisations, setSelectedSpecialisations}) {
    
    const [specOptions, setSpecOptions] = useState(null);

    useEffect(() => {
        const specialisation =  degreeCodeToSpecialisation.find(s => s.degrees.includes(profileInfo.degreeCode))
        const specialisationOptions = specialisation && specialisation.specialisations;
        setSpecOptions(specialisationOptions);

        const userSpecialisations = [profileInfo.specialisationOne, profileInfo.specialisationTwo]
          .filter(s => s !== "" && s !== "None");

        setSelectedSpecialisations(userSpecialisations);
    }, [profileInfo, setSelectedSpecialisations])

    useEffect(() => {
        console.log("selected spec", selectedSpecialisations)
    }, [selectedSpecialisations]);
    
    const handleClick = (specialisationCode) => {
        if (selectedSpecialisations.includes(specialisationCode)) {
            const updatedSpecialisations = selectedSpecialisations.filter(s => s !== specialisationCode && s!=="None");
            setSelectedSpecialisations(updatedSpecialisations);
        } else {
            const updatedSpecialisations = [...selectedSpecialisations, specialisationCode]
            setSelectedSpecialisations(updatedSpecialisations);
        }
    }

    return (
        <div className="spec-filters">
            {specOptions && specOptions.map(({specialisationCode, name}) => {
                return (
                  <button className={`spec-filter 
                    ${selectedSpecialisations.includes(specialisationCode) ? "active" : ""}`} 
                    key={specialisationCode}
                    onClick={() => handleClick(specialisationCode)}
                  >{name}</button>
                )
            })}                        
        </div>
    )
}

export default SpecFilters