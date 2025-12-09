import { ThreeDots } from "react-loader-spinner"

function ChatLoad() {
    return (
        <div>
            <ThreeDots
                visible={true}
                height="10"
                width="30"
                color="white"
                radius="3"
                ariaLabel="three-dots-loading"
                wrapperStyle={{}}
                wrapperClass=""
            />
        </div>
    )
}

export default ChatLoad