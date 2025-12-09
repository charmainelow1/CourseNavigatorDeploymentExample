import '../css/RoadMap.css'
import { useState, useEffect } from 'react'
import { useAuthContext } from '../context/AuthContext'

import { readProfileInformation, removeRoadmapCourse, saveProfileInformation, updateRoadmap } from '../FirestoreServices'
import roadmapData from '../data/roadmapdata.json';
import { LoadPageSmall } from './LoadPage';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faAngleRight, faEye, faPen, faPencil } from '@fortawesome/free-solid-svg-icons';
import CourseDetailsSideBar from '../components/CourseDetailsSideBar';
import SpecFilters from '../components/SpecFilters';
const API_BASE = process.env.REACT_APP_API_URL;

function RoadMap() {
    
    const [loading, setLoading] = useState(true);
    const [profileInfo, setProfileInfo] = useState([]);
    const [coursesByYearSemester, setCoursesByYearSemester] = useState([]);
    const [viewMode, setViewMode] = useState(true); //true: view; false: edit
    const [selectionTabOpen, setSelectionTab] = useState(false);
    const [sideBarValue, setSideBarValue] = useState("");
    const [sideBarOpen, setSideBar] = useState(false);
    const [courseDetails, setCourseDetails] = useState(null);
    const [selectedPlaceholder, setSelectedPlaceholder] = useState(null);
    const { user } = useAuthContext();

    useEffect(() => {
        const readProfile = async () => {
            const profileInfo = await readProfileInformation(user.uid);
            setProfileInfo(profileInfo);

            const roadmap = profileInfo.roadmap;
            setCoursesByYearSemester(roadmap);
            setLoading(false);
        }
        readProfile();
    }, [user]);

    useEffect(() => {
        const readCourseDetails = async () => {
            if (sideBarValue) {
                const response = await fetch(`${API_BASE}/api/course/${sideBarValue}`);
                const details = await response.json();
                setCourseDetails(details[0]);
            }
        }
        readCourseDetails();
    }, [sideBarValue])

    useEffect(() => {if (courseDetails) setSideBar(true);}, [courseDetails])

    const handleReset = () => {
        const roadmap = roadmapData.find(r => 
            r.degree === profileInfo.degreeTitle && 
            r.cohort === profileInfo.cohort &&
            r.type === profileInfo.degreeType
        ).coursesByYearSemester;

        const defaultRoadmap = roadmap.map(r => ({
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

        setCoursesByYearSemester(defaultRoadmap);
        updateRoadmap(user.uid, defaultRoadmap);
    }

    if (loading) return <LoadPageSmall />
    return (
        <div className={`roadmap`}>
            <div className="center">
                <div className="roadmap-header">
                    <p>Showing study plan for 
                        <span className='profile-info'> {profileInfo.degreeCode}, {profileInfo.cohort}, {profileInfo.degreeType}</span>
                    </p>
                    {!viewMode && (
                        <>
                            <button className='roadmap-reset-button' onClick={() => handleReset()}>Reset</button>
                            {/*<button className='outstanding-courses-button'>Outstanding Courses</button>*/}
                        </>
                    )}
                </div>
            <div className="graph scrollable">
                {coursesByYearSemester.map(({year, semester, courses}, index) => {
                    return <SemesterCard 
                      key={index} year={year} semester={semester} courses={courses} viewMode={viewMode}
                      coursesByYearSemester={coursesByYearSemester} setCoursesByYearSemester={setCoursesByYearSemester}
                      setSelectionTab={setSelectionTab} sideBarOpen={sideBarOpen} setSideBar={setSideBar} setSideBarValue={setSideBarValue} selectedPlaceholder={selectedPlaceholder} setSelectedPlaceholder={setSelectedPlaceholder}
                    />
                })}
            </div>
            </div>
            {selectionTabOpen && <CourseSelectionTab 
              setSelectionTab={setSelectionTab} 
              selectedPlaceholder={selectedPlaceholder} 
              profileInfo={profileInfo}
              coursesByYearSemester={coursesByYearSemester}
              setCoursesByYearSemester={setCoursesByYearSemester}
              setSideBar={setSideBar}
            />}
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

            <button className="view-mode-button" onClick={() => setViewMode(!viewMode)}>
                {viewMode ? <><FontAwesomeIcon className="eye-icon" icon={faPencil}/>Edit</> 
                : <><FontAwesomeIcon className="eye-icon" icon={faEye}/>View</>}
            </button>
            {/*<button className="edit-mode-button" onClick={() => setViewMode(false)}>
                <FontAwesomeIcon className="eye-icon" icon={faPencil}/></button>*/}

        </div>
    )
}

function SemesterCard({ year, semester, courses, viewMode, coursesByYearSemester, 
  setCoursesByYearSemester, setSelectionTab, sideBarOpen, setSideBar, setSideBarValue, selectedPlaceholder, setSelectedPlaceholder}) {

    const { user } = useAuthContext();
    const [checkedAll, setCheckedAll] = useState(false);
    //const [checkAllDisabled, setCheckAllDisabled] = useState(true);

    const toggleAllBoxes = () => {
        const checkedSemesterCourses = coursesByYearSemester.map(ysem => {
            if (ysem.year === year && ysem.semester === semester) return {
                ...ysem,
                courses: ysem.courses.map(course => ({
                    ...course, checked: !checkedAll
                }))
            }
            return ysem;
        });
        setCoursesByYearSemester(checkedSemesterCourses);
        updateRoadmap(user.uid, checkedSemesterCourses);
    }

    //update top checkbox according to course checkboxes
    useEffect(() => {
        const semesterCourses = coursesByYearSemester.find(ysem => ysem.year === year && ysem.semester === semester);
        const allChecked = semesterCourses.courses.every((c => c.checked));
        setCheckedAll(allChecked);
    }, [coursesByYearSemester, setCheckedAll, semester, year])

    return (
        <div className='semester-card'>
            <div className='semester-year-text'>
                <p className='year-sem-text'>Year {year}, Semester {semester} </p>
                {viewMode && <input type="checkbox" className="checkbox" checked={checkedAll} 
                    onChange={() => {toggleAllBoxes(); setCheckedAll(!checkedAll);}}/>}
            </div>
            <div className='course-card-list'>
                {viewMode && courses.map((course, index) => {
                    return <ViewableCourseCard key={index} year={year} semester={semester} course={course} coursesByYearSemester={coursesByYearSemester} setCoursesByYearSemester={setCoursesByYearSemester}
                    sideBarOpen={sideBarOpen} setSideBar={setSideBar} setSideBarValue={setSideBarValue}/>;
                })}
                {!viewMode && (
                <>
                    {courses.map((course, index) => {
                        const isElective = course.courseType === 'Non-elective' ? false : true; 
                        if (isElective) {
                            return <PlaceholderCourseCard key={index} year={year} semester={semester} course={course} coursesByYearSemester={coursesByYearSemester} setCoursesByYearSemester={setCoursesByYearSemester} setSelectionTab={setSelectionTab} selectedPlaceholder={selectedPlaceholder} setSelectedPlaceholder={setSelectedPlaceholder}/>;
                        } else {
                            return <EditableCourseCard key={index} year={year} semester={semester} course={course} coursesByYearSemester={coursesByYearSemester} setCoursesByYearSemester={setCoursesByYearSemester}/>;       
                        }
                    })}
                    {/*<button className="add-course-button">Add course</button>*/}
                </>)}             
            </div>
        </div>
    )
}

function ViewableCourseCard({ year, semester, course, coursesByYearSemester, 
  setCoursesByYearSemester, sideBarOpen, setSideBar, setSideBarValue }) {

    const { user } = useAuthContext();

    const [open, setOpen] = useState(false);

    useEffect(() => {
        const validatePrerequisite = async () => {
            //get course prereq by api call
            const route = `${API_BASE}/api/course/${course.courseCode}`
            try {
                const response = await fetch(route);
                const data = await response.json();
                const prerequisites = data[0].prerequisites;
                const open = prerequisites.every((prereqGroup) => {
                    const prereqGroupComplete = prereqGroup.map((prereq) => {
                        const result = coursesByYearSemester.some(s => s.courses.some(
                        c => prereq === c.courseCode && c.checked))
                        return result
                    });

                    if (prereqGroupComplete.length === 0 || prereqGroupComplete.includes(true)) return true
                    return false
                })
                
                setOpen(open)
                return open;
            } catch (error) {} 
        }
        validatePrerequisite();
    }, [course.courseCode, coursesByYearSemester])

    const toggleCheckbox = () => {
        let semesterCoursesIndex = coursesByYearSemester.findIndex(
        (s) => s.year === year && s.semester === semester);
        const semesterCourses = coursesByYearSemester[semesterCoursesIndex].courses;
        const oldCourseIndex = semesterCourses.findIndex((s) => s.courseCode === course.courseCode);
        const updatedSemesterCourses = [...coursesByYearSemester];
        updatedSemesterCourses[semesterCoursesIndex].courses[oldCourseIndex].checked = !updatedSemesterCourses[semesterCoursesIndex].courses[oldCourseIndex].checked;
        setCoursesByYearSemester(updatedSemesterCourses);
        updateRoadmap(user.uid, updatedSemesterCourses);
    }

    return (
        <div className={`viewable-course-card 
          ${course.courseType === 'Non-elective' ? 'non-elective' : (course.courseType === 'MPE' ? "mpe" : "bde")}
          ${open || (course.courseType==="BDE") ? 'open' : 'closed'}`}>
            <div className='course-code'>{ course.courseCode }</div>
            <div className='clickable-course-card'>
                <input className='checkbox' type="checkbox" checked={course.checked} disabled={!open && course.courseType!=='BDE'}
                  onChange={() => toggleCheckbox()}/>
                <button className="view-details-button"
                  onClick={() => {
                    setSideBarValue(course.courseCode);
                    setSideBar(true);
                }}>
                    <FontAwesomeIcon className="arrow-icon" icon={faAngleRight}/></button>
            </div>
        </div>
    )
}

function EditableCourseCard({year, semester, course, coursesByYearSemester, 
  setCoursesByYearSemester}) {
    return (
        <div className='editable-course-card'>
            <div className='course-code'>{ course.courseCode }</div>
        </div>
    )
}

function PlaceholderCourseCard({year, semester, course, coursesByYearSemester, 
  setCoursesByYearSemester, setSelectionTab , selectedPlaceholder, setSelectedPlaceholder}) {

    const openCourseOptions = () => {
        setSelectedPlaceholder({year, semester, course});
        setSelectionTab(true);
    }

    return (
        <div className={`placeholder-course-card 
          ${course.courseCode.includes('SC3xxx') || course.courseCode.includes('SC4xxx') || course.courseCode.includes('BDE') ?
            'unfilled' : 'filled'}
          ${course.courseType === 'MPE'? 'mpe':'bde'}`}>
            <div className='course-code'>{ course.courseCode }</div>
            <FontAwesomeIcon className="pen-icon" icon={faPen} onClick={() => openCourseOptions()}/>
        </div>
    )
}

function CourseSelectionTab({profileInfo, setSelectionTab, selectedPlaceholder, coursesByYearSemester, setCoursesByYearSemester}) {
    const [searchValue, setSearchValue] = useState("");
    const [selectedSpecialisations, setSelectedSpecialisations] = useState(null);
    const [courseOptions, setCourseOptions] = useState([]);
    const [courseToAdd, setCourseToAdd] = useState("")

    useEffect(() => {

        const readMpeOptions = async () => {

            if (!selectedSpecialisations) return;

            if (selectedSpecialisations.length === 0 ) {
                const route = `${API_BASE}/courses/${profileInfo.degreeCode}/MPE`
                try {
                    const response = await fetch(route);
                    const data = await response.json();
                    const options = filterByLevel(data)
                    setCourseOptions(options);
                } catch (error) {}

            } else {
                let unfilteredOptions = [];
                await Promise.all(
                    selectedSpecialisations.map(async (s) => {
                        const route = `${API_BASE}/api/courses/${profileInfo.degreeCode}/MPE/${s}`;
                        try {
                            const response = await fetch(route);
                            const data = await response.json();

                            data.forEach((d) => {
                                if (!unfilteredOptions.some((c) => c.courseCode === d.courseCode)) unfilteredOptions.push(d);
                            })
                        } catch (error) {
                            console.error(`Failed to fetch courses for MPE`);
                        }
                    })
                );
                const options = filterByLevel(unfilteredOptions);
                setCourseOptions(options);
            }
        }

        const filterByLevel = (unfilteredOptions) => {
            const selectedPlaceholderCourse = selectedPlaceholder.course.electiveType;
            const isAnyMPE = selectedPlaceholderCourse.includes('SC3xxx') && selectedPlaceholderCourse.includes('SC4xxx');
            const is3kMPE = selectedPlaceholderCourse.includes('SC3xxx');
            const is4kMPE = selectedPlaceholderCourse.includes('SC4xxx');

            let options;

            if (isAnyMPE) {
                options = unfilteredOptions;
            } else if (is3kMPE) {
                options = unfilteredOptions.filter((o) => o.courseCode.includes('SC3'));
            } else if (is4kMPE) {
                options = unfilteredOptions.filter((o) => o.courseCode.includes('SC4'));
            }
            return options;
        }

        const readBdeOptions = async () => {
            const route = `${API_BASE}/api/BDE`
                try {
                    const response = await fetch(route);
                    const options = await response.json();
                    setCourseOptions(options);
                } catch (error) {}  
        }

        if (selectedPlaceholder.course.courseType === "MPE") {
            readMpeOptions();
        } else readBdeOptions();

    }, [selectedPlaceholder, selectedSpecialisations, setCourseOptions, profileInfo])

    const addCourse = () => {
        if (courseToAdd) {
            let semesterCoursesIndex = coursesByYearSemester.findIndex(
            (s) => s.year === selectedPlaceholder.year && s.semester === selectedPlaceholder.semester);
            const semesterCourses = coursesByYearSemester[semesterCoursesIndex].courses;
            const oldCourseIndex = semesterCourses.findIndex((s) => s.courseCode === selectedPlaceholder.course.courseCode);
            const updatedSemesterCourses = [...coursesByYearSemester];
            updatedSemesterCourses[semesterCoursesIndex].courses[oldCourseIndex].courseCode = courseToAdd;
            
            setCoursesByYearSemester(updatedSemesterCourses);
            updateRoadmap(profileInfo.uid, updatedSemesterCourses);
        }
    }

    return (
        <>
            <div className='dark-overlay' onClick={() => setSelectionTab(false)}></div>
            <div className='selection-tab'>
                <h4>Select Course to Add</h4>
                
                <div className='close-selection-tab-button'>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">
                        <path d="M18 6L6 18M6 6L18 18" stroke="grey" strokeWidth="3" strokeLinecap="round" onClick={() => setSelectionTab(false)}/>
                    </svg>
                </div>
                
                {selectedPlaceholder.course.courseType === "MPE" && <SpecFilters profileInfo={profileInfo} 
                  selectedSpecialisations={selectedSpecialisations} 
                  setSelectedSpecialisations={setSelectedSpecialisations}/>}

                {/*<input 
                    placeholder="Search courses..."     
                    value={searchValue} 
                    onChange={(e) => setSearchValue(e.target.value)}/>*/}
                <div className='course-options-div'>
                        <select
                          className="course-options-dropdown"
                          value={courseToAdd}
                          onChange={(e) => setCourseToAdd(e.target.value)}>
                        <option value="" disabled>{`Select ${selectedPlaceholder.course.electiveType} Course`}</option>
                        {courseOptions && courseOptions.map((course, index) => {
                            return <option key={index} value={course.courseCode}>{course.courseCode} {course.title}</option> 
                        })}
                        </select>
                </div>

                <div>
                    <button className='add-course-button' onClick={() => {
                        addCourse();
                        setSelectionTab(false);
                    }}>Add course</button>
                </div>
            </div>
        </>
    )
}

export default RoadMap;