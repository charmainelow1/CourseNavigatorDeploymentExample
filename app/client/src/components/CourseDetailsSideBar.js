import '../css/CourseDetailsSideBar.css';

function CourseDetailsSideBar({
    courseCode, title, au, description, intendedLearningOutcomes, prerequisites, semesterAvailability, 
    setSideBar
}) {
    return (
        <>
        <div className='dark-overlay' onClick={() => setSideBar(false)}></div>
        <div className="side-bar">
            <div className='course-header'>
                <h3>
                    <span className="courseCode">{courseCode} </span>
                    <span className="courseTitle">{title} </span>
                    <span className="aus">({au} AUs)</span>
                </h3>
                <button className="close-button" onClick={() => setSideBar(false)}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">
                        <path d="M18 6L6 18M6 6L18 18" stroke="grey" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                </button>
            </div>
            <div className='description'>
                <p className='bold'>Description</p>
                <p>{description}</p>
            </div>
            {intendedLearningOutcomes && intendedLearningOutcomes.length > 0 &&
            <div className='intended-learning-outcomes'>
                <p className='bold'>Intended Learning Outcomes</p>
                {intendedLearningOutcomes.map((outcome, index) => {
                  return <ul key={index}>{outcome}</ul>})}
            </div>}
            {prerequisites && prerequisites.length > 0 &&
            <div className='prerequisites'>
                <p className='bold'>Prerequisites</p>
                {prerequisites.map((prereq, index) => {
                  return <ul key={index}>{prereq}</ul>})}
            </div>}
            {semesterAvailability && 
            <div className='semester-availability'>
                <p className='bold'>Semester Availability</p>
                {semesterAvailability.map((sem, index) => {
                  return <ul key={index}>{sem}</ul>})}
            </div>}
        </div>
        </>
    )
}

export default CourseDetailsSideBar