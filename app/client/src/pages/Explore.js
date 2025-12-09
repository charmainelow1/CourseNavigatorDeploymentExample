import '../css/Explore.css'
import { useState, useEffect } from 'react'
import { useAuthContext } from '../context/AuthContext'

import { addSavedCourses, readProfileInformation, removeSavedCourses } from '../FirestoreServices'
import { LoadPageSmall } from './LoadPage';
import CourseDetailsSideBar from '../components/CourseDetailsSideBar';
import SpecFilters from '../components/SpecFilters';
const API_BASE = process.env.REACT_APP_API_URL;

function Explore() {

    const [loading, setLoading] = useState(true);
    const [tabValue, setTabValue] = useState("All");
    const [sideBarOpen, setSideBar] = useState(false);
    const [sideBarValue, setSideBarValue] = useState("")
    const [courseDetails, setCourseDetails] = useState({});
    const [searchValue, setSearchValue] = useState("");
    const [savedFilterOn, setSavedFilter] = useState(false);
    const { user } = useAuthContext();
    const [profileInfo, setProfileInfo] = useState([]);
    const [availCourses, setAvailCourses] = useState([]);
    const [displayedCourses, setDisplayedCourses] = useState([]);
    const [savedCourses, setSavedCourses] = useState([]);
    const [selectedSpecialisations, setSelectedSpecialisations] = useState(null);

    useEffect(() => {
        const readProfile = async () => {
            const profileInfo = await readProfileInformation(user.uid);
            setProfileInfo(profileInfo);
            setSavedCourses(profileInfo.savedCourses);
        }
        readProfile();
    }, [user]);

    useEffect(() => {
        const readCourses = async () => {

            if (tabValue === "BDE") {
                const route = `${API_BASE}/api/bde/${user.degreeCode}`;
                try {
                    const response = await fetch(route);
                    const data = await response.json();
                    setAvailCourses(data);
                    setLoading(false);
                } catch (error) {
                    console.error(`Failed to fetch courses for ${profileInfo.degreeCode}, ${tabValue}`);
                }  
            } else if (tabValue !== "MPE") {
              let route = "";
              tabValue === "All" ? 
                route = `${API_BASE}/api/courses/${profileInfo.degreeCode}`:
                route = `${API_BASE}/api/courses/${profileInfo.degreeCode}/${tabValue}`;

                try {
                    const response = await fetch(route);
                    const data = await response.json();
                    setAvailCourses(data);
                    setLoading(false);
                } catch (error) {
                    console.error(`Failed to fetch courses for ${profileInfo.degreeCode}, ${tabValue}`);
                }  
            } else if (tabValue === "MPE") {
                if (selectedSpecialisations && selectedSpecialisations.length === 0) {
                    const route = `${API_BASE}/api/courses/${profileInfo.degreeCode}/MPE`;
                    try {
                        const response = await fetch(route);
                        const data = await response.json();
                        setAvailCourses(data);
                        setLoading(false);
                    } catch (error) {
                        console.error(`Failed to fetch courses for ${profileInfo.degreeCode}, ${tabValue}`);
                    } 
                } else if (selectedSpecialisations && selectedSpecialisations.length > 0 ) {
                    const aggregatedData = [];

                    await Promise.all(
                        selectedSpecialisations.map(async (s) => {
                            const route = `${API_BASE}/api/courses/${profileInfo.degreeCode}/MPE/${s}`;
                            try {
                                const response = await fetch(route);
                                const data = await response.json();

                                data.forEach((d) => {
                                    if (!aggregatedData.some((c) => c.courseCode === d.courseCode)) aggregatedData.push(d);
                                })
                            } catch (error) {
                                console.error(`Failed to fetch courses for ${profileInfo.degreeCode}, ${tabValue}`);
                            }
                        })
                    );

                    setAvailCourses(aggregatedData);
                    setLoading(false);
                }
            }
                 
        }
        readCourses();
    }, [profileInfo, tabValue, selectedSpecialisations, user.degreeCode])

    useEffect(() => {
        const courseDetails = availCourses.find(c => c.courseCode === sideBarValue);
        setCourseDetails(courseDetails);
    }, [availCourses, sideBarValue])


    const handleToggleSave = (courseCode) => {
        if (savedCourses.includes(courseCode)) {
            removeSavedCourses(profileInfo.uid, courseCode);
            const updatedSavedCourses = savedCourses.filter((id) => id !== courseCode);
            setSavedCourses(updatedSavedCourses);
        } else {
            addSavedCourses(profileInfo.uid, courseCode);
            const updatedSavedCourses = [...savedCourses, courseCode]
            setSavedCourses(updatedSavedCourses);
        }
    }

    useEffect(() => {
        const matchSearchValue = (course) => course.title.toLowerCase().includes(searchValue.toLowerCase()) ||
        course.courseCode.toLowerCase().includes(searchValue.toLowerCase());
        const matchSaved = (course) => savedCourses.includes(course.courseCode);

        const updatedDisplayedCourses = savedFilterOn ? 
        availCourses.filter(course => matchSearchValue(course) && matchSaved(course)) :
        availCourses.filter(course => matchSearchValue(course));

        setDisplayedCourses(updatedDisplayedCourses)
    }, [availCourses, savedCourses, savedFilterOn, searchValue])

    if (loading) return <LoadPageSmall />
    return (
        <div className="explore-page">
            <div className="center">
                <p>Showing courses for <b>{profileInfo.degreeCode}</b></p>
                <div className="extra-filters">
                    <form>
                        <div className="search-bar" >
                            <input 
                                placeholder="Search courses..."     
                                value={searchValue} 
                                onChange={(e) => setSearchValue(e.target.value)} />
                        </div>
                    </form>
                    <select className="course-type-dropdown"
                    value={tabValue}
                    onChange={(e) => {setTabValue(e.target.value)}}>
                        <option value="All">All</option>
                        <option value="MPE">MPE</option>
                        <option value="BDE">BDE</option>
                        <option value="Core">Core</option>
                    </select>
                    {<button className={`saved-courses-filter ${savedFilterOn ? "active" : ""}`}
                        onClick={() => setSavedFilter(!savedFilterOn)}>Saved only</button>}
                    {tabValue === "MPE" && <SpecFilters profileInfo={profileInfo} 
                      selectedSpecialisations={selectedSpecialisations} 
                      setSelectedSpecialisations={setSelectedSpecialisations}/>}
                </div>
                <div className="recommended">
                    <div className="recommended-courses scrollable">
                        {displayedCourses.map(({courseCode, title, au, description}, index) => {
                            return <CourseCard 
                                key={courseCode} 
                                courseCode={courseCode} 
                                courseTitle={title} 
                                academicUnits={au} 
                                description={description}
                                saved={savedCourses.includes(courseCode)}
                                toggleSave={(courseCode) => handleToggleSave(courseCode)}
                                setSideBar={setSideBar}
                                setSideBarValue={setSideBarValue}
                            />
                        })}
                    </div>
                </div>
            </div>
            {sideBarOpen && courseDetails && <CourseDetailsSideBar 
                courseCode={courseDetails.courseCode}
                title={courseDetails.title}
                au={courseDetails.au}
                description={courseDetails.description}
                intendedLearningOutcomes={courseDetails.intendedLearningOutcomes}
                prerequisites={courseDetails.prerequisites}
                semesterAvailability={courseDetails.semesters}
                setSideBar={setSideBar}
            />}
        </div>
    )
}

function CourseCard({ 
    courseCode, courseTitle, academicUnits, description, saved,
    toggleSave, setSideBar, setSideBarValue
}) {
    return (
        <div className="course-card">
            <div className="course-meta">
                <p>
                    <span className='course-code'>{courseCode} </span> 
                    <span>{courseTitle} </span> 
                    <span>({academicUnits} AUs)</span>
                </p>
            </div>
            <p className="course-description">{description}</p>

            <div className="buttons-area">
                <button className="save-course-button" onClick={() => toggleSave(courseCode)}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill={saved ? "#5390d9":"#6a6b70"} className="bi bi-bookmark-fill"><path d="M2 2v13.5a.5.5 0 0 0 .74.439L8 13.069l5.26 2.87A.5.5 0 0 0 14 15.5V2a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2"/></svg>
                </button>
                <button className='full-text-button' onClick={() => {
                    setSideBarValue(courseCode);
                    setSideBar(true);
                }}>Show More...</button>
            </div>
        </div>
    )
}

export default Explore;