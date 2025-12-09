## 1. Set-up
import os
from dotenv import load_dotenv

ENV = os.getenv("ENV", "development")
if ENV == "production":
    load_dotenv(".env.production")
else:
    load_dotenv(".env.development")

from neo4j import GraphDatabase
from langchain_neo4j import GraphCypherQAChain, Neo4jGraph
from langgraph.graph import StateGraph, END

from langchain.chat_models import AzureChatOpenAI
from langchain_core.prompts.prompt import PromptTemplate

from langchain_openai.embeddings.azure import AzureOpenAIEmbeddings

NEO4J_URI = os.getenv("NEO4J_URI")
NEO4J_USERNAME = os.getenv("NEO4J_USERNAME")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE")

neo4j_graph = Neo4jGraph(
    url = NEO4J_URI, username = NEO4J_USERNAME, password = NEO4J_PASSWORD, database = NEO4J_DATABASE, enhanced_schema=True
)

driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USERNAME, NEO4J_PASSWORD))

llm = AzureChatOpenAI(
    openai_api_key=os.getenv("AZURE_OPENAI_API_KEY"),
    azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
    openai_api_version=os.getenv("AZURE_OPENAI_API_VERSION"),
    deployment_name=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME")
)

embeddings = AzureOpenAIEmbeddings(
    deployment=os.getenv("AZURE_OPENAI_EMBEDDINGS_DEPLOYMENT"),
    model=os.getenv("AZURE_OPENAI_EMBEDDINGS_MODEL"),
    azure_endpoint=os.getenv("AZURE_OPENAI_EMBEDDINGS_ENDPOINT"),
    openai_api_key=os.getenv("AZURE_OPENAI_EMBEDDINGS_API_KEY"),
    openai_api_version=os.getenv("AZURE_OPENAI_EMBEDDINGS_VERSION"),
    chunk_size=1000,
    validate_base_url=False
)

## 2. LLM Call functions

from pydantic import BaseModel, Field
from typing import List
from langchain.output_parsers import PydanticOutputParser

from langchain.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain.globals import set_debug

import json

def llmResponse(systemPrompt, query):
    
    messages = [
        ("system", systemPrompt),
        ("human", query)
    ]
    
    ai_msg = llm.invoke(messages)
    return ai_msg.content


def graphRag(schema, examples, question):
    
    CYPHER_GENERATION_TEMPLATE = """Task:Generate Cypher statement to query a graph database.
    Instructions:
    Use only the provided relationship types and properties in the schema.
    Do not use any other relationship types or properties that are not provided.
    Schema:
    {schema}
    Note: Do not include any explanations or apologies in your responses.
    Do not respond to any questions that might ask anything else than for you to construct a Cypher statement.
    Do not include any text except the generated Cypher statement.
    Examples: Here are a few examples of generated Cypher statements for particular questions:
    {examples}
    The question is:
    {question}"""

    CYPHER_GENERATION_PROMPT = PromptTemplate(
        input_variables=["schema", "examples", "question"], template=CYPHER_GENERATION_TEMPLATE
    )

    chain = GraphCypherQAChain.from_llm(
        llm=llm,
        graph=neo4j_graph,
        verbose=True,
        cypher_prompt=CYPHER_GENERATION_PROMPT,
        top_k=2,
        allow_dangerous_requests=True,
        validate_cypher=True
    )

    return chain.invoke({
        "schema": schema,
        "examples": examples,
        "query": question
    })

## 3. Defining Agents

def rewrite_query(state):
    chat_history = state["chat_history"]
    query = state["query"]
    
    systemPrompt = """You are a query rewriter."""
    prompt = f"""Given the following query, determine if it is unclear or out of context. If the query is referring to something from prior conversation (e.g. "it", "that"), rephrase the follow up question to be a standalone question such that it includes context from both the user and the ai. Otherwise, return the original question.
    
    Query: {query}
    
    Preceding Chat History:
    {chat_history}

    Standalone Question:
    """
     
    rewritten_query = llmResponse(systemPrompt, prompt)

    return {"rewritten_query": rewritten_query}

def determine_query_type(state):
    rewritten_query = state["rewritten_query"]
    
    systemPrompt = """You are a query classifier. Your task is to determine which category best describes the user's query:
    1. Course Information: The user is asking about specific course details (e.g. prerequisites, course content, semester availability).
    2. Course Recommendations: The user is seeking suggestions on what courses to take. This may include Major Prescribed Electives (MPE) courses and/or Broadening and Deepening Elective (BDE) courses.
    3. None of the Above: The query does not fall into categories (1) or (2).
    
    Respond with the number 1, 2, or 3 only."""

    message = f"The query is: {rewritten_query}"
    
    response = llmResponse(systemPrompt, message)
    
    query_type = "other"
    if "1" in response: #course info Q&A
        query_type = "course_info"
    elif "2" in response: #course recs
        query_type = "rec"
        
    return {"query_type": query_type}

def query_type_router(state):
    return state["query_type"]

def infer_specifications(state):
    rewritten_query = state["rewritten_query"]
    
    systemPrompt = "Your role is to infer specifications about course recommendations from the given user query. The course recommendations may be pertaining to Major Prescribed Elective (MPE) courses, or Broadening and Deepening Elective (BDE) courses.These specifications should be relevant to the inclusion or exclusion of certain courses. List the deductions but do not explain them. If there are no specific deductions to be made, simply respond with \"No extra specification\"."
    prompt = f"The user query is as follows: {rewritten_query}"
    
    specifications = llmResponse(systemPrompt, prompt)
    
    return {"query_specifications": specifications}

def determine_rec_type(state):
    query = state["query"]
    user_degree = state["profile"].degree
    
    systemPrompt = f"""You are a query classifier. Your task is to determine which category best describes the user's query:
    1. MPE recommendation: The user is seeking recommendations for Major Prescribed Elective Courses, which may include SC3xxx or SC4xxx courses related to the the field of {user_degree}.
    2. BDE recommendation: The user is seeking recommendations for Broadening and Deepening Elective Courses, which may include courses unrelated to the field of {user_degree}.
    3. No specification: The user does not specify if they are looking for MPE or BDE courses.
    
    Respond with the number 1, 2, or 3 only."""

    message = f"The query is: {query}"
    
    response = llmResponse(systemPrompt, message)
    
    rec_type = "no specification"
    if "1" in response:
        rec_type = "mpe"
    elif "2" in response:
        rec_type = "bde"
    
    return {"rec_type": rec_type}

def rec_type_router(state):
    return state["rec_type"]

def invalidate_request(state):
    response = """Sorry, I can only answer queries related to course recommendations."""
    return {"response": response}

def get_course_info(state):
    response = """Sorry but I can't answer queries specific to course details. However, I can recommend elective courses according to your request."""
    return {"response": response}

## 3.1. MPE Recommender Agents
def infer_mpe_preferences(state):
    profile = state["profile"] #contains info about user's preferences, including degree program, specialisation, and interests
    query = state["query"]
    chat_history = state["chat_history"]

    class LLMResponse(BaseModel):
        careerInterests: List[str] = Field("Jobs that align with the students' profile")
        academicInterests: List[str] = Field("Topics and subjects relevant to the students' study")
    
    pydantic_parser = PydanticOutputParser(pydantic_object=LLMResponse)
    
    prompt = PromptTemplate(
        template="""Your role is to deduce the career and academic interests of a student. 
        
        Make your deduction using the following steps:
        1. Deduce the user's interests from the given query, if sufficient information is available.
        2. ONLY If the given query does not provide useful information about their interests, deduce their interests from the chat history. Otherwise, ignore the chat history.
        3. ONLY If the chat history does not provide useful information about their interests, deduce their interests using profile information. Otheriwse, ignore the profile information (degree program and specialisation).
        
        Deduce the area(s) of interest, including:
        1. Career Interests: Jobs that align with the students' profile, and their descriptions
        2. Academic Interests: Topics and subjects relevant to the students' study, and their descriptions
        
        Include both broad and narrow fields in your response, where applicable. Describe each interest in a few sentences at most. Do not explain the deductions.
        \n{profile_info}
        \n{format_instructions}\n""",
        input_variables=["course_info"],
        partial_variables={"format_instructions": pydantic_parser.get_format_instructions()},
    )
    
    profile_info = f"""Degree Program: {profile.degree}
    Specialisation: {profile.specialisation}
    Query: {query}
    Chat history: {chat_history}"""

    chain = prompt | llm | pydantic_parser
    result = chain.invoke({"profile_info": profile_info})
    
    academic_interests = result.academicInterests
    career_interests = result.careerInterests

    return {"academic_interests": academic_interests, "career_interests": career_interests}

def retrieve_courses_by_acad(state):
    
    academic_interests = state["academic_interests"]
    degree_code = state["profile"].degreeCode
    
    shortlisted_courses = []
    
    for interest in academic_interests:
        interest_embedding = embeddings.embed_query(interest)
        
        cypher = """MATCH (c:Course)-[:OFFERED_BY]->(d:Degree {degreeCode: $degreeCode}),
        (c)-[:HAS_TYPE]->(t:Type {typeName: "MPE"})
        WITH c, gds.similarity.cosine($interestEmbedding, c.course_description_embeddings) AS similarity
        RETURN c.title AS courseTitle, similarity
        ORDER BY similarity DESC
        LIMIT 5"""
        
        with driver.session() as session:
            results = session.run(
                cypher, embedding=interest_embedding, 
                parameters={"degreeCode": degree_code, "interestEmbedding": interest_embedding}
            )
            top_course_matches = results.data()
            for match in top_course_matches:
                if match not in shortlisted_courses:
                    shortlisted_courses.append(match)

    return {"shortlisted_courses_acad": shortlisted_courses}

def retrieve_courses_by_career(state):
    
    def resolve_career_representation(state):
        career_interests = state["career_interests"]
        
        shortlisted_career_representations = []
        
        for career in career_interests:
            interest_embedding = embeddings.embed_query(career)
            
            cypher = """
            MATCH (c:Career)
            WHERE c.career_representation_embedding IS NOT NULL
            WITH c, gds.similarity.cosine(c.career_representation_embedding, $interestEmbedding) AS similarity
            RETURN c.careerTitle AS career, similarity
            ORDER BY similarity DESC
            LIMIT 3
            """
            
            with driver.session() as session:
                results = session.run(
                    cypher, embedding=interest_embedding, 
                    parameters={"interestEmbedding": interest_embedding}
                )
                
                top_career_matches = results.data()
                for match in top_career_matches:
                    if match not in shortlisted_career_representations:
                        shortlisted_career_representations.append(match)
        
        # get top 3 by similarity score only
        shortlisted_career_representations = sorted(
            shortlisted_career_representations, 
            key=lambda x: x['similarity'], 
            reverse=True)[:3]
        
        shortlisted_career_representations = [s["career"] for s in shortlisted_career_representations]
        
        print(shortlisted_career_representations)
        
        return shortlisted_career_representations
    
    def get_skills_from_career(shortlisted_career_representations): 
        skills = []
        
        for career in shortlisted_career_representations:
            query = """MATCH (c:Career {careerTitle: $careerTitle})
            RETURN c.aggregatedSkills AS skills"""
            
            results = neo4j_graph.query(query, params={"careerTitle": career})
            skills += results[0]['skills']
        
        deduplicated_skills = list(set(skills))
        skills_string = ", ".join(deduplicated_skills)
        
        print(skills_string)
        return skills_string
    
    
    def retrieve_courses_by_skill(state, skills):
        skill_embeddings = embeddings.embed_query(skills)
        degree_code = state["profile"].degreeCode
        
        cypher = """
        MATCH (c:Course)-[:OFFERED_BY]->(d:Degree {degreeCode: $degreeCode}),
        (c)-[:HAS_TYPE]->(t:Type {typeName: "MPE"})
        WITH c, gds.similarity.cosine($skillEmbedding, c.course_description_embeddings) AS similarity
        RETURN c.title AS courseTitle, similarity
        ORDER BY similarity DESC
        LIMIT 10"""
        
        with driver.session() as session:
            result = session.run(cypher, parameters={"skillEmbedding": skill_embeddings, "degreeCode": degree_code}, topK=3)
            return result.data()
        
    shortlisted_career_representations = resolve_career_representation(state)
    skills_from_career = get_skills_from_career(shortlisted_career_representations)
    courses = retrieve_courses_by_skill(state, skills_from_career)
    
    return {"shortlisted_courses_career": courses}

def rerank_mpe_courses(state):
    def aggregate_shortlisted_courses(state):
        courses_acad = state["shortlisted_courses_acad"]
        courses_career = state["shortlisted_courses_career"]
        
        shortlisted_courses = courses_acad + courses_career
        aggregated_courses = {}
    
        for c in shortlisted_courses:
            courseTitle = c["courseTitle"]
            similarity = c["similarity"]
            
            if courseTitle not in aggregated_courses.keys():
                aggregated_courses[courseTitle] = similarity
            elif aggregated_courses[courseTitle] < similarity:
                aggregated_courses[courseTitle] = similarity
        
        top10_courses = dict(
            sorted(
                aggregated_courses.items(),
                key=lambda x: x[1],
                reverse=True
            )[:10]
        )
        
        return top10_courses
    
    def create_prompt(top10_courses):
        
        partial_prompt = ""
        
        #retrieve information about each course
        for c in top10_courses:
            cypher = """MATCH (c:Course) WHERE c.title = $courseTitle 
            RETURN c.courseCode AS courseCode, c.inferredSummary AS summary"""
            with driver.session() as session:
                result = session.run(cypher, parameters={"courseTitle": c}).data()
                summary = result[0]["summary"]
                courseCode = result[0]["courseCode"]
                partial_prompt += f"""Course: {courseCode} {c}\nSummary: {summary}"""
        
        partial_prompt = partial_prompt.replace("{", "{{").replace("}", "}}")
        return partial_prompt
    
    def rate_courses(state, partial_prompt):
        
        #set_debug(True)
        
        query_specifications = state["query_specifications"]
        rewritten_query = state["rewritten_query"]
        academic_interests = state["academic_interests"]
        career_interests = state["career_interests"]
        
        class LLMResponse(BaseModel):
            courses: List[str] = Field("Course code and title")
        
    
        pydantic_parser = PydanticOutputParser(pydantic_object=LLMResponse)
    
        prompt = PromptTemplate(
            template=f"""Rate the recommendation suitability of each candidate course. Score each course on a scale of 0 to 1 (0=least suitable, 1=most suitable). Provide a one to two-line explanation for each score.
            
            Use only the following metrics to influence your rating:
            1. Consider query specifications.
            2. Consider the user's academic and career interests.
            3. Use the information summary about each candidate course to make your decision.
            
            Specifications: {query_specifications}
            Academic Interests: {academic_interests}
            Career Interests: {career_interests}
            Candidate Courses:
            {partial_prompt}""",
            partial_variables={"format_instructions": pydantic_parser.get_format_instructions()},
        )

        chain = prompt | llm | StrOutputParser()
        rated_courses = chain.invoke({
            "rewritten_query": rewritten_query, 
            "academic_interests": academic_interests, 
            "career_interests": career_interests,
            "partial_prompt": partial_prompt})
        
        print("7* rate_courses")
        print("rated courses: ", rated_courses)
        return rated_courses
    
    def extract_rated_courses(rated_courses):
        systemPrompt = """Your role is to extract the top 3 most highly rated courses by their score, from the given text. Return only the list of course codes and titles."""
        prompt = f"""The given text is as follows: {rated_courses}"""
        
        #set_debug(True)
        
        extracted_courses = llmResponse(systemPrompt, prompt)
        print("7* extract_rated_courses")
        print("extracted courses: ", extracted_courses)
        return extracted_courses
        
    top10_courses = aggregate_shortlisted_courses(state)
    partial_prompt = create_prompt(top10_courses)
    rated_courses = rate_courses(state, partial_prompt)
    reranked_courses = extract_rated_courses(rated_courses)
    
    return {"recommended_courses": reranked_courses}

def explain_mpe_recommendations(state):
    rewritten_query = state["rewritten_query"]
    recommended_courses = state["recommended_courses"]
    academic_interest = state["academic_interests"]
    career_interest = state["career_interests"]
    specialisation = state["profile"].specialisation
    
    systemPrompt = f"""Your role is to explain course recommendations, specifically Major Prescribed Elective (MPE) courses. Explain only the courses in the list of recommended courses by addressing the user query.
    
    You may bolster the explanation with the user's predicted academic and career interests given the fulfilment of both conditions listed below.
    - Condition 1: The relationship between the user's specialisation and predicted academic/career interests is strong.
    - Condition 2: The explanation generated would be insufficient otherwise."""
    
    prompt = f"""The query is as follows:
    Recommended Courses: {recommended_courses}
    User Query: {rewritten_query}
    Specialisation: {specialisation}
    Predicted Academic Interest: {academic_interest}
    Predicted Career Interest: {career_interest}"""
    
    response = llmResponse(systemPrompt, prompt)
    return {"response": response}

## 3.2 BDE Recommender Agents
def infer_bde_preferences(state):
    profile = state["profile"] #contains info about user's preferences, including degree program, specialisation, and interests
    query = state["rewritten_query"]

    class LLMResponse(BaseModel):
        domains: List[str] = Field("Unrelated but associated domains that could supplement the student's study")
    
    pydantic_parser = PydanticOutputParser(pydantic_object=LLMResponse)
    
    prompt = PromptTemplate(
        template="""Your role is to suggest domains for a student's learning exploration. These domains may not be directly related to the student's degree program. 
        
        Make your suggestion using the following steps:
        1. If the user query indicates interest in a particular domain, ensure the recommended domains are of said interest.
        2. If the user query does not indicate any particular interest, recommend domains that could supplement the student's knowledge gained from their degree program.
        
        Deduce the area(s) of interest, including:
        1. Domains: Associated fields that could supplement the student's learning, and their descriptions
        
        Include both broad and narrow fields in your response, where applicable. Describe each interest in a few sentences at most. Do not explain the deductions.
        \n{profile_info}
        \n{format_instructions}\n""",
        input_variables=["course_info"],
        partial_variables={"format_instructions": pydantic_parser.get_format_instructions()},
    )
    
    profile_info = f"""Degree Program: {profile.degree}
    Specialisation: {profile.specialisation}
    Query: {query}"""

    chain = prompt | llm | pydantic_parser
    result = chain.invoke({"profile_info": profile_info})
    
    return {"bde_preferences": result.domains}

def retrieve_bde_courses(state):
    bde_preferences = state["bde_preferences"]
    bde_preferences = ", ".join(bde_preferences)
    domain_embeddings = embeddings.embed_query(bde_preferences)
    
    cypher = """MATCH (c:Course)-[:HAS_TYPE]->(t:Type {typeName: "BDE"})
    WITH c, gds.similarity.cosine($domainEmbedding, c.course_description_embeddings) AS similarity
    RETURN c.title AS courseTitle, similarity
    ORDER BY similarity DESC
    LIMIT 10"""
    
    with driver.session() as session:
        result = session.run(cypher, parameters={"domainEmbedding": domain_embeddings}, topK=10)
        courses = result.data()
    
    print("shortlisted bde: ", courses)
    return {"shortlisted_bde_courses": courses}

def rerank_bde_courses(state):

    def create_prompt(top10_courses):
        
        partial_prompt = ""
        
        #retrieve information about each course
        for c in top10_courses:
            cypher = """MATCH (c:Course) WHERE c.title = $courseTitle 
            RETURN c.courseCode AS courseCode, c.inferredSummary AS summary"""
            with driver.session() as session:
                result = session.run(cypher, parameters={"courseTitle": c["courseTitle"]}).data()
                print("result", result)
                summary = result[0]["summary"]
                courseCode = result[0]["courseCode"]
                partial_prompt += f"""Course: {courseCode} {c}\nSummary: {summary}"""
                print(partial_prompt)
        
        partial_prompt = partial_prompt.replace("{", "{{").replace("}", "}}")

        return partial_prompt
    
    def rate_courses(state, partial_prompt):
        
        set_debug(True)
        
        query_specifications = state["query_specifications"]
        rewritten_query = state["rewritten_query"]
        
        class LLMResponse(BaseModel):
            courses: List[str] = Field("Course code and title")
        
    
        pydantic_parser = PydanticOutputParser(pydantic_object=LLMResponse)
    
        prompt = PromptTemplate(
            template=f"""Rate the recommendation suitability of each candidate course. Score each course on a scale of 0 to 1 (0=least suitable, 1=most suitable). Provide a one to two-line explanation for each score.
            
            Use only the following metrics to influence your rating:
            1. Consider query specifications.
            2. Consider the relevance of the course to the recommended domains.
            3. Use the information summary about each candidate course to make your decision.
            
            Specifications: {query_specifications}
            Candidate Courses:
            {partial_prompt}""",
            partial_variables={"format_instructions": pydantic_parser.get_format_instructions()},
        )

        chain = prompt | llm | StrOutputParser()
        rated_courses = chain.invoke({
            "rewritten_query": rewritten_query, 
            "partial_prompt": partial_prompt})
        
        print("7* rate_courses")
        print("rated courses: ", rated_courses)
        return rated_courses
    
    def extract_rated_courses(rated_courses):
        systemPrompt = """Your role is to extract the top 3 most highly rated courses by their score, from the given text. Return only the list of course codes and titles."""
        prompt = f"""The given text is as follows: {rated_courses}"""
        
        #set_debug(True)
        
        extracted_courses = llmResponse(systemPrompt, prompt)
        print("7* extract_rated_courses")
        print("extracted courses: ", extracted_courses)
        return extracted_courses

    top10_courses = state["shortlisted_bde_courses"]
    partial_prompt = create_prompt(top10_courses)
    rated_courses = rate_courses(state, partial_prompt)
    reranked_courses = extract_rated_courses(rated_courses)
    
    return {"recommended_courses": reranked_courses}

def explain_bde_recommendations(state):
    rewritten_query = state["rewritten_query"]
    recommended_courses = state["recommended_courses"]
    recommended_domains = state["bde_preferences"]
    
    systemPrompt = f"""Your role is to explain course recommendations, specifically Broadening and Deepening Elective (BDE) courses by addressing the user query. Explain only the courses in the list of recommended courses. You may reference the recommended areas of learning in your explanation if the explanation is insufficient otherwise."""
    
    prompt = f"""The query is as follows:
    Recommended Courses: {recommended_courses}
    User Query: {rewritten_query}
    Recommended areas of learning: {recommended_domains}"""
    
    response = llmResponse(systemPrompt, prompt)
    return {"response": response}

## 4. Graph Orchestration
from typing import TypedDict, List, Optional
from pydantic import BaseModel

class ChatHistory(BaseModel):
    sender: str
    message: str

class Profile(BaseModel):
    degree: str
    degreeCode: str
    specialisation: Optional[str]

class CourseRecommendationState(TypedDict):
    profile: Profile
    query: str
    chat_history: str #Optional[ChatHistory]
    rewritten_query: str
    query_type: str
    query_specifications: str
    
    academic_interests: List[str]
    shortlisted_courses_acad: str
    career_interests: List[str]
    shortlisted_courses_career: str
    
    bde_preferences: List[str]
    shortlisted_bde_courses: str
    
    recommended_courses: str
    response: str
    
graph = StateGraph(CourseRecommendationState)

### CREATE NODES

#GENERAL
graph.add_node("rewrite_query", rewrite_query)
graph.add_node("determine_query_type", determine_query_type)
graph.add_node("infer_specifications", infer_specifications)
graph.add_node("determine_rec_type", determine_rec_type)

graph.add_node("get_course_info", get_course_info)
graph.add_node("invalidate_request", invalidate_request)

#MPE REC
graph.add_node("infer_mpe_preferences", infer_mpe_preferences)
graph.add_node("retrieve_courses_by_acad", retrieve_courses_by_acad)
graph.add_node("retrieve_courses_by_career", retrieve_courses_by_career)
graph.add_node("rerank_mpe_courses", rerank_mpe_courses)
graph.add_node("explain_mpe_recommendations", explain_mpe_recommendations)

#BDE REC
graph.add_node("infer_bde_preferences", infer_bde_preferences)
graph.add_node("retrieve_bde_courses", retrieve_bde_courses)
graph.add_node("rerank_bde_courses", rerank_bde_courses)
graph.add_node("explain_bde_recommendations", explain_bde_recommendations)


### SET CONNECTIONS

graph.set_entry_point("rewrite_query")
graph.add_edge("rewrite_query", "determine_query_type")

# validation
graph.add_conditional_edges( 
    "determine_query_type",
    query_type_router,
    {
        "course_info": "get_course_info",
        "rec": "infer_specifications",
        "other": "invalidate_request"
    }
)

graph.add_edge("get_course_info", END)
graph.add_edge("invalidate_request", END)

# Decide to run MPE or BDE Pipeline
graph.add_edge("infer_specifications", "determine_rec_type")
graph.add_conditional_edges( 
    "determine_rec_type",
    rec_type_router,
    {
        "mpe": "infer_mpe_preferences",
        "no specification": "infer_mpe_preferences",
        "bde": "infer_bde_preferences",
    }
)

#MPE Rec Pipeline
graph.add_edge("infer_mpe_preferences", "retrieve_courses_by_acad")
graph.add_edge("retrieve_courses_by_acad", "retrieve_courses_by_career")
graph.add_edge("retrieve_courses_by_career", "rerank_mpe_courses")
graph.add_edge("rerank_mpe_courses", "explain_mpe_recommendations")
graph.add_edge("explain_mpe_recommendations", END)

#BDE Rec Pipeline
graph.add_edge("infer_bde_preferences", "retrieve_bde_courses")
graph.add_edge("retrieve_bde_courses", "rerank_bde_courses")
graph.add_edge("rerank_bde_courses", "explain_bde_recommendations")
graph.add_edge("explain_bde_recommendations", END)

runnable = graph.compile()

class Response(BaseModel):
    query: str
    profile: Profile
    chat_history: str
    
def get_response(input: Response):
    result = runnable.invoke(input)
    return result