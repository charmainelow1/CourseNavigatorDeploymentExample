import '../css/Profile.css'
import { useState, useEffect } from 'react'
import { useAuthContext } from '../context/AuthContext'

import { readProfileInformation, saveProfileInformation } from '../FirestoreServices'
import { degreeCodeToTitle } from '../data/degreeCodeToTitle'
import { degreeCodeToSpecialisation } from '../data/degreeCodeToSpecialisation'
import { LoadPageSmall } from './LoadPage'

import roadmapData from '../data/roadmapdata.json';

function Profile() {

    /*DEGREE FIELDS*/
    const [degreeCode, setDegreeCode] = useState("")
    const [cohort, setCohort] = useState("")
    const [degreeType, setDegreeType] = useState("")
    const [specialisationOne, setSpecialisationOne] = useState("None")
    const [specialisationTwo, setSpecialisationTwo] = useState("None")

    /*FIELD OPTIONS*/
    const [cohortOptions, setCohortOptions] = useState([])
    const [degreeTypeOptions, setDegreeTypeOptions] = useState([])
    const [specialisationOneOptions, setSpecialisationOneOptions] = useState([])
    const [specialisationTwoOptions, setSpecialisationTwoOptions] = useState([])

    const [loading, setLoading] = useState(true);
    const { user, isProfileComplete, updateProfileCompletion } = useAuthContext();
    const [saved, setSaved] = useState(false);

    const [warning, setWarning] = useState("");

    const [profileInfo, setProfileInfo] = useState();

    useEffect(() => {
        const readProfile = async () => {
            const profileInfo = await readProfileInformation(user.uid);
            setProfileInfo(profileInfo);
            setLoading(false);
        }
        readProfile();
    }, [user]);

    async function handleProfileSave() {
        
        setWarning("");
        if (degreeCode && cohort && degreeType) {
            try {
                const degreeTitle = degreeCodeToTitle[degreeCode];
                const roadmap = roadmapData.find(r => 
                    r.degree === degreeTitle && 
                    r.cohort === cohort &&
                    r.type === degreeType
                ).coursesByYearSemester;

                if (degreeCode !== profileInfo.degreeCode) {
                    const roadmapChecklist = roadmap.map(r => ({
                        ...r,
                        courses: r.courses.map(courseCode => {
                            let courseType;
                            if (courseCode.includes('BDE')) {
                                courseType = 'BDE'
                            } else if (courseCode.includes('SC3xxx') || courseCode.includes('SC4xxx')) {
                                courseType = 'MPE'
                            } else {
                                courseType = 'Non-elective'
                            }

                            if (courseType === 'Non-elective') {
                                return {courseCode, courseType, checked: false}
                            } else return {courseCode, electiveType: courseCode, courseType, checked: false}
                        })
                    }))

                    await saveProfileInformation(
                        user.uid, degreeCode, degreeTitle, cohort, degreeType, 
                        specialisationOne, specialisationTwo, roadmapChecklist
                    );
                } else {
                    await saveProfileInformation(
                        user.uid, degreeCode, degreeTitle, cohort, degreeType, 
                        specialisationOne, specialisationTwo, profileInfo.roadmap
                    );
                }

                setSaved(true);
                
                await updateProfileCompletion();
                setTimeout(() => setSaved(false), 2000);
                window.location.href = "/roadmap";
            } catch (e) {
                console.error(e);
            }
        }
        else {
            //warning to fill up all fields
            setWarning("Please fill up all fields");
        }
    }

    /*LOAD FIELDS BASED ON DEGREE PROGRAMME*/
    const degreeProgrammes = require('../data/degreeProgrammes.json');

    useEffect(() => {
        const degreeProgramme = degreeProgrammes.find(d => d.degreeCode === degreeCode);
        if (degreeProgramme) {
            setCohortOptions(Object.keys(degreeProgramme.cohorts));
        }
    }, [degreeCode, degreeProgrammes])

    useEffect(() => { 
        const degreeProgramme = degreeProgrammes.find(d => d.degreeCode === degreeCode);
        if (degreeProgramme && cohort) {
            setDegreeTypeOptions(degreeProgramme.cohorts[cohort]);
        }
    }, [cohort, degreeCode, degreeProgrammes])

    useEffect(() => {
        const specialisations = degreeCodeToSpecialisation.find(s => s.degrees.includes(degreeCode));
        if (specialisations) {
            setSpecialisationOneOptions(specialisations.specialisations)
        } else {
            setSpecialisationOneOptions([]);
            setSpecialisationOne("None");
            setSpecialisationTwo("None");
        }
    }, [degreeCode])

    useEffect(() => {
        const specialisationTwoOptions = specialisationOneOptions.filter(o => o.specialisationCode !== specialisationOne)
        specialisationOne !== "None" ? setSpecialisationTwoOptions(specialisationTwoOptions) : setSpecialisationTwoOptions([])
    }, [specialisationOne, specialisationOneOptions])

    /*LOAD SAVED INFO*/
    useEffect(() => {
        const readProfile = async () => {
            const profileInfo = await readProfileInformation(user.uid);
            setDegreeCode(profileInfo.degreeCode);
            setCohort(profileInfo.cohort);
            setDegreeType(profileInfo.degreeType);
            setSpecialisationOne(profileInfo.specialisationOne);
            setSpecialisationTwo(profileInfo.specialisationTwo);
            setLoading(false);
        }
        readProfile();
    }, [user]);
    
    if (loading) return <LoadPageSmall />
    return (
        <div className="profile-page">
            <div className="center">
                <h3>Profile {user.email}</h3>
                {/*<div className="user-id"><p>Registered Email <span className="user-email">{user.email}</span> </p></div>*/}
                <div className="dropdown-area">
                    <div className="degree-info-area">
                        <p>Degree</p>
                        <select
                            className="degree-dropdown"
                            value={degreeCode}
                            onChange={(e) => {
                                setDegreeCode(e.target.value);
                                setCohort("");
                                setDegreeTypeOptions([])
                                setDegreeType("");
                                setSpecialisationOne("None");
                                setSpecialisationTwo("None");
                                setSpecialisationOneOptions([]);
                                setSpecialisationTwoOptions([]);
                            }}>
                            <option value="" disabled>Select Degree</option>
                            {Object.entries(degreeCodeToTitle).map(([code, title]) => {
                                return <option key={code} value={code}>{title}</option>
                            })}
                        </select>
                    </div>
                    <div className="cohort-info-area">
                        <p>Cohort</p>
                        <select
                            className="cohort-dropdown"
                            value={cohort}
                            onChange={(e) => {
                                setCohort(e.target.value);
                                setDegreeType("");
                            }}>
                            <option value="" disabled>Select Cohort</option>
                            {cohortOptions.length > 0 && cohortOptions.map((year, index) => {
                                    return <option key={index} value={year}>{year}</option>
                            })}
                        </select>
                    </div>
                    <div className="degree-type-info-area">
                        <p>Degree Type</p>
                        <select
                            className="degree-type-dropdown"
                            value={degreeType}
                            onChange={(e) => setDegreeType(e.target.value)}>
                            <option value="" disabled>Select Degree Type</option>
                            {degreeTypeOptions.length > 0 && degreeTypeOptions.map((degType, index) => {
                                return <option key={index} value={degType}>{degType}</option>
                            })}
                        </select>
                    </div>
                    <div className="specialisation-info-area">
                        <p>Specialisation(s)</p>
                        <select
                            className="specialisation-dropdown"
                            value={specialisationOne}
                            onChange={(e) => setSpecialisationOne(e.target.value)}>
                            <option value="" disabled>Select Specialisation #1</option>
                            <option value="None">None</option>
                            {specialisationOneOptions.length > 0 && specialisationOneOptions.map(({specialisationCode, name}, index) => {
                                return <option key={index} value={specialisationCode}>{name}</option> 
                            })}
                        </select>
                        <select
                            className="specialisation-dropdown"
                            value={specialisationTwo}
                            onChange={(e) => setSpecialisationTwo(e.target.value)}>
                            <option value="" disabled>Select Specialisation #2</option>
                            <option value="None">None</option>
                            {specialisationTwoOptions.length > 0 && specialisationTwoOptions.map(({specialisationCode, name}, index) => {
                                return <option key={index} value={specialisationCode}>{name}</option> 
                            })}
                        </select>
                    </div>
                    <button
                    className={saved ? "profile-save-saved" : "profile-save-default"}
                    onClick={handleProfileSave}>{saved ? "Saved" : "Save"}</button>
                    {warning ? <div className='profile-incomplete-warning'>{warning}</div>: ""}
                </div>
            </div>
        </div>
    )
}

export default Profile