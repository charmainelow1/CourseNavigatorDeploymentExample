import os
from dotenv import load_dotenv

from langchain_neo4j import Neo4jGraph

ENV = os.getenv("ENV", "development")
if ENV == "production":
    load_dotenv(".env.production")
else:
    load_dotenv(".env.development")

NEO4J_URI = os.getenv("NEO4J_URI")
NEO4J_USERNAME = os.getenv("NEO4J_USERNAME")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE")

kg = Neo4jGraph(
    url = NEO4J_URI, username = NEO4J_USERNAME, password = NEO4J_PASSWORD, database = NEO4J_DATABASE
)

import json
with open('../../neo4j/data/course_data/courses.json', 'r') as file:
    course_data = json.load(file)

#integrate NTU Roadmaps' data where applicable:
def integrate_roadmaps_data(result):
    
    course_map = {r['courseCode']: r for r in course_data}
    integrated_result = [course_map.get(r['courseCode'], r) for r in result]
    
    return integrated_result


def retrieve_courses(degreeCode): 
    #route: /api/courses/{DEGREE_CODE}, e.g. /api/courses/CSC
    degreeCode = degreeCode.upper()
    
    cypher_query = """
        MATCH (c:Course)-[:OFFERED_BY]->(d:Degree {degreeCode: $degreeCode})
        RETURN c.courseCode AS courseCode, c.title AS title, c.academicUnits AS au, c.description AS description"""
    
    parameters = {
        "degreeCode": degreeCode
    }
    
    result = kg.query(cypher_query, parameters)
    integrated_result = integrate_roadmaps_data(result)
    return integrated_result

def retrieve_courses_by_code(courseCode):
    #route: /api/courses/{COURSE_CODE} e.g. /api/courses/SC1003
    
    course = [course for course in course_data if course["courseCode"] == courseCode]
    
    if course != []:
        print("found in roadmaps data")
        return course
    
    cypher_query = """
        MATCH (c:Course {courseCode: $courseCode})
        RETURN c.courseCode AS courseCode, c.title AS title, c.academicUnits AS au, c.description AS description""" 
    parameters = {"courseCode": courseCode}
    result = kg.query(cypher_query, parameters)
    print("found in neo4j")
    return result

def retrieve_courses_by_type(degreeCode, typeName): 
    #route: /api/courses/{DEGREE_CODE}/{COURSE_TYPE} e.g. /api/courses/CE
    
    degreeCode = degreeCode.upper()
    
    cypher_query = """
    MATCH (c:Course)-[:OFFERED_BY]->(d:Degree {degreeCode: $degreeCode})
    MATCH (c)-[:HAS_TYPE]->(t:Type {typeName: $typeName})
    RETURN c.courseCode AS courseCode, c.title AS title, c.academicUnits AS au, c.description AS description"""
    
    parameters = {
        "degreeCode": degreeCode,
        "typeName": typeName
    }
    
    result = kg.query(cypher_query, parameters)
    integrated_result = integrate_roadmaps_data(result)
    return integrated_result


def retrieve_courses_by_specialisation(degreeCode, specialisationId):
    #route: /api/courses/{DEGREE_CODE}/MPE/{SPECIALISATION_CODE} e.g. /api/courses/CE/MPE/CE_IoT
    degreeCode = degreeCode.upper()
    
    cypher_query = """
    MATCH (c:Course)-[:OFFERED_BY]->(d:Degree {degreeCode: $degreeCode})
    MATCH (c)-[:HAS_TYPE]->(t:Type {typeName: "MPE"})
    MATCH (s:SpecialisationTrack {specialisation_id: $specialisationId})-[:CONTAINS]->(c)
    RETURN c.courseCode AS courseCode, c.title AS title, c.academicUnits AS au, c.description AS description"""

    parameters = {
        "degreeCode": degreeCode,
        "specialisationId": specialisationId
    }
    
    result = kg.query(cypher_query, parameters)
    integrated_result = integrate_roadmaps_data(result)
    return integrated_result

def retrieve_bde_courses(degreeCode):
    #route: /api/courses/{DEGREE_CODE}/BDE e.g. /api/BDE/CSC
    cypher_query = """MATCH (c:Course)-[:HAS_TYPE]->(t:Type {typeName: "BDE"})
    WHERE NOT (c)-[:OFFERED_BY]->(:Degree {degreeCode: $degreeCode})
    RETURN c.courseCode AS courseCode, c.title AS title, c.academicUnits AS au, c.description AS description"""
    
    parameters = {
        "degreeCode": degreeCode,
    }
    
    result = kg.query(cypher_query, parameters)
    return result